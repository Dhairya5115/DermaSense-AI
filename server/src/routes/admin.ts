import { Router } from 'express';
import type { PipelineStage } from 'mongoose';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { DailyLog } from '../models/DailyLog.js';
import { MoleLog } from '../models/MoleLog.js';
import { Question } from '../models/Question.js';
import { Scan } from '../models/Scan.js';
import { User } from '../models/User.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

const ISSUE_TAG_STAGES: PipelineStage[] = [
  {
    $project: {
      userId: 1,
      avgOil: {
        $avg: ['$zones.forehead.oiliness', '$zones.nose.oiliness', '$zones.cheeks.oiliness', '$zones.chin.oiliness'],
      },
      avgDry: {
        $avg: ['$zones.forehead.dryness', '$zones.nose.dryness', '$zones.cheeks.dryness', '$zones.chin.dryness'],
      },
      maxAcne: {
        $max: ['$zones.forehead.acneScore', '$zones.nose.acneScore', '$zones.cheeks.acneScore', '$zones.chin.acneScore'],
      },
    },
  },
  {
    $project: {
      userId: 1,
      tags: {
        $concatArrays: [
          { $cond: [{ $gte: ['$maxAcne', 42] }, ['acne'], []] },
          { $cond: [{ $gte: ['$avgOil', 46] }, ['oiliness'], []] },
          { $cond: [{ $gte: ['$avgDry', 42] }, ['dryness'], []] },
        ],
      },
    },
  },
  { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
  { $unwind: '$user' },
];

const GROUP_AND_COUNT_STAGES: PipelineStage[] = [
  { $project: { tags: 1, groupKey: 1 } },
  { $unwind: '$tags' },
  { $group: { _id: { group: '$groupKey', tag: '$tags' }, count: { $sum: 1 } } },
  {
    $group: {
      _id: '$_id.group',
      total: { $sum: '$count' },
      tags: { $push: { tag: '$_id.tag', count: '$count' } },
    },
  },
  { $sort: { total: -1 } },
];

type RawIssueRow = { _id: string; total: number; tags: Array<{ tag: string; count: number }> };

function toIssueRows(rows: RawIssueRow[], key: string) {
  return rows.map((row) => {
    const out: Record<string, string | number> = { [key]: row._id, total: row.total, acne: 0, oiliness: 0, dryness: 0 };
    for (const t of row.tags) out[t.tag] = t.count;
    return out as { [k: string]: string | number } & { total: number; acne: number; oiliness: number; dryness: number };
  });
}

const AGE_ORDER = ['Under 18', '18–24', '25–34', '35–44', '45+', 'Age not shared'];

/** GET /api/admin/analytics — aggregation pipelines for the admin dashboard. */
adminRouter.get('/analytics', async (_req, res) => {
  const [users, scans, logs, questions, moles] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    Scan.countDocuments(),
    DailyLog.countDocuments(),
    Question.countDocuments(),
    MoleLog.countDocuments(),
  ]);

  const cityPipeline: PipelineStage[] = [
    ...ISSUE_TAG_STAGES,
    {
      $project: {
        tags: 1,
        groupKey: {
          $cond: [
            { $gt: [{ $strLenCP: { $ifNull: ['$user.city', ''] } }, 0] },
            '$user.city',
            'Not shared',
          ],
        },
      },
    },
    ...GROUP_AND_COUNT_STAGES,
    { $limit: 10 },
  ];

  const agePipeline: PipelineStage[] = [
    ...ISSUE_TAG_STAGES,
    {
      $project: {
        tags: 1,
        groupKey: {
          $let: {
            vars: { age: { $ifNull: ['$user.age', -1] } },
            in: {
              $switch: {
                branches: [
                  { case: { $lt: ['$$age', 0] }, then: 'Age not shared' },
                  { case: { $lt: ['$$age', 18] }, then: 'Under 18' },
                  { case: { $lt: ['$$age', 25] }, then: '18–24' },
                  { case: { $lt: ['$$age', 35] }, then: '25–34' },
                  { case: { $lt: ['$$age', 45] }, then: '35–44' },
                ],
                default: '45+',
              },
            },
          },
        },
      },
    },
    ...GROUP_AND_COUNT_STAGES,
  ];

  const [cityRaw, ageRaw, skinTypeRaw, recentDocs, allScansForTotals] = await Promise.all([
    Scan.aggregate<RawIssueRow>(cityPipeline),
    Scan.aggregate<RawIssueRow>(agePipeline),
    User.aggregate<{ name: string; value: number }>([
      { $match: { role: 'user' } },
      { $group: { _id: { $ifNull: ['$skinType', 'Not set'] }, value: { $sum: 1 } } },
      { $project: { _id: 0, name: '$_id', value: 1 } },
      { $sort: { value: -1 } },
    ]),
    User.find({ role: 'user' })
      .sort({ createdAt: -1 })
      .limit(7)
      .select({ name: 1, email: 1, city: 1, age: 1, skinType: 1, role: 1, createdAt: 1 })
      .lean(),
    Scan.aggregate<{ _id: null; acne: number; oiliness: number; dryness: number; avgScore: number }>([
      {
        $group: {
          _id: null,
          acne: {
            $sum: {
              $cond: [
                {
                  $gte: [
                    {
                      $max: [
                        '$zones.forehead.acneScore',
                        '$zones.nose.acneScore',
                        '$zones.cheeks.acneScore',
                        '$zones.chin.acneScore',
                      ],
                    },
                    42,
                  ],
                },
                1,
                0,
              ],
            },
          },
          oiliness: {
            $sum: {
              $cond: [
                {
                  $gte: [
                    {
                      $avg: [
                        '$zones.forehead.oiliness',
                        '$zones.nose.oiliness',
                        '$zones.cheeks.oiliness',
                        '$zones.chin.oiliness',
                      ],
                    },
                    46,
                  ],
                },
                1,
                0,
              ],
            },
          },
          dryness: {
            $sum: {
              $cond: [
                {
                  $gte: [
                    {
                      $avg: [
                        '$zones.forehead.dryness',
                        '$zones.nose.dryness',
                        '$zones.cheeks.dryness',
                        '$zones.chin.dryness',
                      ],
                    },
                    42,
                  ],
                },
                1,
                0,
              ],
            },
          },
          avgScore: { $avg: '$overallScore' },
        },
      },
    ]),
  ]);

  const issuesByCity = toIssueRows(cityRaw, 'city');
  const issuesByAgeGroup = toIssueRows(ageRaw, 'ageGroup').sort(
    (a, b) => AGE_ORDER.indexOf(String(a.ageGroup)) - AGE_ORDER.indexOf(String(b.ageGroup))
  );
  const totalsRow = allScansForTotals[0];

  res.json({
    totals: {
      users,
      scans,
      logs,
      questions,
      moles,
      acneScans: totalsRow?.acne ?? 0,
      oilinessScans: totalsRow?.oiliness ?? 0,
      drynessScans: totalsRow?.dryness ?? 0,
      averageSkinScore: totalsRow?.avgScore ? Math.round(totalsRow.avgScore * 10) / 10 : null,
    },
    skinTypeDistribution: skinTypeRaw,
    issuesByCity,
    issuesByAgeGroup,
    recentUsers: recentDocs.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      city: u.city || '—',
      age: u.age ?? null,
      skinType: u.skinType ?? 'Not set',
      createdAt: u.createdAt,
    })),
    generatedAt: new Date().toISOString(),
  });
});
