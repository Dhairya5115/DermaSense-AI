import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { Question } from '../models/Question.js';
import {
  QUESTION_ANSWER_SYSTEM,
  buildQuestionAnswerPrompt,
  questionAnswerFallback,
  questionAnswerGeminiSchema,
  questionAnswerSchema,
} from '../prompts/questionAnswer.js';
import { generateStructured } from '../services/gemini.js';
import { generateAlias } from '../utils/alias.js';
import { ApiError, parse } from '../utils/http.js';

export const questionsRouter = Router();

const emptyToUndef = (v: unknown) => (v === '' || v === undefined || v === null ? undefined : v);

const listQuerySchema = z.object({
  page: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).optional()),
  limit: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).max(30).optional()),
  search: z.preprocess(emptyToUndef, z.string().trim().max(80).optional()),
});

const createSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(140),
  body: z.string().trim().min(10, 'Please add a little more detail (at least 10 characters)').max(3000),
  alias: z.string().trim().min(2).max(40).optional(),
});

const updateSchema = z
  .object({
    title: z.string().trim().min(5).max(140).optional(),
    body: z.string().trim().min(10).max(3000).optional(),
  })
  .refine((d) => d.title !== undefined || d.body !== undefined, { message: 'Provide a title or body to update' });

const replySchema = z.object({
  body: z.string().trim().min(2, 'Reply is too short').max(1500),
  alias: z.string().trim().min(2).max(40).optional(),
});

type ReplyDoc = { _id: unknown; alias: string; body: string; createdAt?: Date };
type QuestionLike = {
  _id: unknown;
  userId: unknown;
  anonymousAlias: string;
  title: string;
  body: string;
  aiAnswer: string;
  aiSource: string;
  communityReplies: ReplyDoc[];
  createdAt?: Date;
  updatedAt?: Date;
};

function mapListItem(q: QuestionLike, viewerId?: string) {
  return {
    id: String(q._id),
    alias: q.anonymousAlias,
    title: q.title,
    body: q.body,
    aiAnswer: q.aiAnswer,
    aiSource: q.aiSource,
    repliesCount: q.communityReplies?.length ?? 0,
    createdAt: q.createdAt,
    isOwner: !!viewerId && String(q.userId) === viewerId,
  };
}

function mapDetail(q: QuestionLike, viewerId?: string) {
  return {
    ...mapListItem(q, viewerId),
    replies: (q.communityReplies ?? []).map((r) => ({
      id: String(r._id),
      alias: r.alias,
      body: r.body,
      createdAt: r.createdAt,
    })),
  };
}

async function generateAnswer(title: string, body: string) {
  return generateStructured({
    system: QUESTION_ANSWER_SYSTEM,
    prompt: buildQuestionAnswerPrompt(title, body),
    schema: questionAnswerGeminiSchema,
    validator: questionAnswerSchema,
    fallback: () => questionAnswerFallback(title, body),
    temperature: 0.55,
  });
}

/** GET /api/questions?page=1&limit=10&search=acne — community feed (no user identity exposed). */
questionsRouter.get('/', optionalAuth, async (req, res) => {
  const q = parse(listQuerySchema, req.query);
  const page = q.page ?? 1;
  const limit = q.limit ?? 10;

  const filter: Record<string, unknown> = {};
  if (q.search) {
    const safe = q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ title: { $regex: safe, $options: 'i' } }, { body: { $regex: safe, $options: 'i' } }];
  }

  const [total, docs] = await Promise.all([
    Question.countDocuments(filter),
    Question.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean<QuestionLike[]>(),
  ]);

  res.json({
    questions: docs.map((d) => mapListItem(d, req.user?.id)),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

/** POST /api/questions — create a question and attach an instant AI answer. */
questionsRouter.post('/', requireAuth, async (req, res) => {
  const body = parse(createSchema, req.body);
  const { data, source } = await generateAnswer(body.title, body.body);

  const alias = body.alias?.trim() || generateAlias(`${req.user!.id}:${body.title}:${Date.now()}`);
  const created = await Question.create({
    userId: req.user!.id,
    anonymousAlias: alias,
    title: body.title,
    body: body.body,
    aiAnswer: data.answer,
    aiSource: source,
    communityReplies: [],
  });

  res.status(201).json({ question: mapDetail(created.toObject() as QuestionLike, req.user!.id) });
});

/** GET /api/questions/:id */
questionsRouter.get('/:id', optionalAuth, async (req, res) => {
  const doc = await Question.findById(req.params.id).lean<QuestionLike>();
  if (!doc) throw new ApiError(404, 'Question not found');
  res.json({ question: mapDetail(doc, req.user?.id) });
});

/** POST /api/questions/:id/replies — add a community reply. */
questionsRouter.post('/:id/replies', requireAuth, async (req, res) => {
  const body = parse(replySchema, req.body);
  const doc = await Question.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Question not found');

  const alias = body.alias?.trim() || generateAlias(`${req.user!.id}:reply:${Date.now()}`);
  doc.communityReplies.push({ alias, body: body.body, createdAt: new Date() });
  await doc.save();
  res.status(201).json({ question: mapDetail(doc.toObject() as QuestionLike, req.user!.id) });
});

/** PATCH /api/questions/:id — owner or admin can edit; the AI answer is refreshed to match. */
questionsRouter.patch('/:id', requireAuth, async (req, res) => {
  const body = parse(updateSchema, req.body);
  const doc = await Question.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Question not found');
  if (String(doc.userId) !== req.user!.id && req.user!.role !== 'admin') {
    throw new ApiError(403, 'You can only edit your own questions');
  }
  if (body.title !== undefined) doc.title = body.title;
  if (body.body !== undefined) doc.body = body.body;

  const { data, source } = await generateAnswer(doc.title, doc.body);
  doc.aiAnswer = data.answer;
  doc.aiSource = source;
  await doc.save();
  res.json({ question: mapDetail(doc.toObject() as QuestionLike, req.user!.id) });
});

/** DELETE /api/questions/:id — owner or admin. */
questionsRouter.delete('/:id', requireAuth, async (req, res) => {
  const doc = await Question.findById(req.params.id);
  if (!doc) throw new ApiError(404, 'Question not found');
  if (String(doc.userId) !== req.user!.id && req.user!.role !== 'admin') {
    throw new ApiError(403, 'You can only delete your own questions');
  }
  await doc.deleteOne();
  res.json({ ok: true });
});
