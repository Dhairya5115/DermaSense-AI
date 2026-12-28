// End-to-end API smoke test. Usage: node scripts/smoke.mjs (server must be running on :5000)
import sharp from 'sharp';

const BASE = process.env.API_URL || 'http://localhost:5000/api';
let passed = 0;
let failed = 0;

function check(name, cond, extra = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name} ${extra}`);
  }
}

async function api(path, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: form ? form : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function makeFaceJpeg(opts = {}) {
  const { skin = '#D9A57F', bg = '#EDE7DF', dark = '#3B2A22', bump = false } = opts;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600">
  <rect width="600" height="600" fill="${bg}"/>
  <ellipse cx="300" cy="310" rx="170" ry="215" fill="${skin}"/>
  <path d="M150 250 Q300 110 450 250 Q440 170 300 150 Q160 170 150 250Z" fill="${dark}"/>
  <ellipse cx="235" cy="290" rx="26" ry="12" fill="#2b1d18"/>
  <ellipse cx="365" cy="290" rx="26" ry="12" fill="#2b1d18"/>
  <path d="M270 410 Q300 432 330 410" stroke="#8a3b3b" stroke-width="8" fill="none" stroke-linecap="round"/>
  ${
    bump
      ? `<circle cx="300" cy="320" r="16" fill="#7a3b2a"/><circle cx="325" cy="335" r="11" fill="#8a4632"/><circle cx="285" cy="345" r="9" fill="#8a4632"/><circle cx="120" cy="200" r="5" fill="#7a3b2a"/><circle cx="135" cy="215" r="4" fill="#7a3b2a"/>`
      : `<ellipse cx="300" cy="330" rx="60" ry="40" fill="${skin}" opacity="0.9"/>`
  }
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

async function makeMoleJpeg({ spotRadius = 26, offsetX = 0, offsetY = 0, jagged = false } = {}) {
  const cx = 150 + offsetX;
  const cy = 150 + offsetY;
  const spot = jagged
    ? `<path d="M ${cx - spotRadius} ${cy} Q ${cx - spotRadius - 12} ${cy - spotRadius} ${cx} ${cy - spotRadius - 6} Q ${cx + spotRadius + 10} ${cy - spotRadius + 4} ${cx + spotRadius} ${cy + 6} Q ${cx + spotRadius - 6} ${cy + spotRadius + 12} ${cx - 6} ${cy + spotRadius} Q ${cx - spotRadius - 6} ${cy + spotRadius - 4} ${cx} ${cy} Z" fill="#3a2418"/>`
    : `<ellipse cx="${cx}" cy="${cy}" rx="${spotRadius}" ry="${spotRadius * 0.85}" fill="#3a2418"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300">
  <rect width="300" height="300" fill="#E2B591"/>
  ${spot}
  <circle cx="${cx + 8}" cy="${cy - 6}" r="4" fill="#2a180f"/>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}

async function main() {
  // Wait for server
  for (let i = 0; i < 40; i += 1) {
    try {
      const h = await fetch(`${BASE}/health`);
      if (h.ok) break;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  console.log('\n[health]');
  const health = await api('/health');
  check('health ok', health.status === 200 && health.json.ok === true, JSON.stringify(health.json));
  console.log('   mode:', health.json.aiMode, '| storage:', health.json.storage, '| db:', health.json.db);

  console.log('\n[auth]');
  const demoLogin = await api('/auth/login', { method: 'POST', body: { email: 'demo@dermasense.in', password: 'Demo@1234' } });
  check('demo login', demoLogin.status === 200 && !!demoLogin.json.token, JSON.stringify(demoLogin.json));
  const token = demoLogin.json.token;
  const adminLogin = await api('/auth/login', { method: 'POST', body: { email: 'admin@dermasense.in', password: 'Admin@1234' } });
  check('admin login', adminLogin.status === 200 && adminLogin.json.user.role === 'admin');
  const adminToken = adminLogin.json.token;
  const badLogin = await api('/auth/login', { method: 'POST', body: { email: 'demo@dermasense.in', password: 'wrong' } });
  check('bad login rejected 401', badLogin.status === 401);
  const me = await api('/auth/me', { token });
  check('me returns profile', me.status === 200 && me.json.user.email === 'demo@dermasense.in');
  const noAuth = await api('/auth/me');
  check('me without token 401', noAuth.status === 401);
  const regEmail = `tester${Date.now()}@example.com`;
  const reg = await api('/auth/register', { method: 'POST', body: { name: 'Test User', email: regEmail, password: 'Password@123', city: 'Surat', age: 27, skinType: 'oily' } });
  check('register new user', reg.status === 201 && !!reg.json.token, JSON.stringify(reg.json));
  const regDup = await api('/auth/register', { method: 'POST', body: { name: 'Test User', email: regEmail, password: 'Password@123' } });
  check('duplicate register 409', regDup.status === 409);
  const badReg = await api('/auth/register', { method: 'POST', body: { name: 'X', email: 'not-an-email', password: 'short' } });
  check('validation 400', badReg.status === 400 && Array.isArray(badReg.json.details));

  console.log('\n[scans]');
  const face = await makeFaceJpeg();
  const faceForm = new FormData();
  faceForm.append('image', new Blob([face], { type: 'image/jpeg' }), 'selfie.jpg');
  faceForm.append('skinTone', JSON.stringify({ hex: '#C68B6B', undertone: 'warm', shadeCategory: 'Medium' }));
  const analyze = await api('/scans/analyze', { method: 'POST', token, form: faceForm });
  check('analyze multipart selfie', analyze.status === 201 && !!analyze.json.scan?.zones?.forehead, JSON.stringify(analyze.json).slice(0, 400));
  const scan = analyze.json.scan;
  console.log('   source:', scan?.aiSource, '| overall:', scan?.overallScore, '| skinTone:', JSON.stringify(scan?.skinTone));
  check('scan has all 4 zones + hairBeard', ['forehead', 'nose', 'cheeks', 'chin'].every((z) => scan?.zones?.[z] && typeof scan.zones[z].acneScore === 'number') && !!scan?.hairBeard?.hairType && Array.isArray(scan?.hairBeard?.tips));
  check('client skin tone preserved', scan?.skinTone?.hex === '#C68B6B' && scan?.skinTone?.undertone === 'warm');
  check('image URL stored', typeof scan?.imageUrl === 'string' && scan.imageUrl.length > 0, scan?.imageUrl);
  // JSON base64 variant
  const analyze2 = await api('/scans/analyze', { method: 'POST', token, body: { imageBase64: `data:image/jpeg;base64,${face.toString('base64')}` } });
  check('analyze JSON base64', analyze2.status === 201 && !!analyze2.json.scan?._id, JSON.stringify(analyze2.json).slice(0, 300));
  const noImage = await api('/scans/analyze', { method: 'POST', token, body: {} });
  check('analyze without image 400', noImage.status === 400);
  const list = await api('/scans', { token });
  check('scan history', list.status === 200 && list.json.scans.length >= 3);
  const detail = await api(`/scans/${scan._id}`, { token });
  check('scan detail', detail.status === 200 && detail.json.scan._id === scan._id);
  const progress = await api(`/scans/${scan._id}/progress`, { method: 'POST', token });
  check('4-week progress timeline', progress.status === 200 && progress.json.milestones?.length === 4 && progress.json.milestones[0].week === 1, JSON.stringify(progress.json).slice(0, 300));
  console.log('   progress source:', progress.json.source);

  console.log('\n[routine]');
  const routine = await api('/routine/check', {
    method: 'POST',
    token,
    body: { items: ['The Derma Co 0.3% Retinol Face Serum', 'Vitamin C', 'Salicylic Acid', 'Minimalist 10% Niacinamide Face Serum', 'Moisturiser'] },
  });
  const rc = routine.json;
  check('routine check returns conflicts', routine.status === 200 && rc.conflicts?.length >= 2, JSON.stringify(rc).slice(0, 300));
  check('high severity conflict flagged (Retinol × Vitamin C)', rc.conflicts?.some((c) => c.severity === 'high' && /retinol/i.test(c.ingredientA + c.ingredientB) && /vitamin c/i.test(c.ingredientA + c.ingredientB)));
  check('product name matched', rc.items?.some((i) => /0\.3% Retinol/.test(i.matchedProduct || i.label)));
  check('schedule has AM & PM', rc.schedule?.am?.length > 0 && rc.schedule?.pm?.length > 0);
  console.log('   conflicts:', rc.conflicts?.map((c) => `${c.severity}:${c.ingredientA}×${c.ingredientB}`).join(' | '));
  console.log('   source:', rc.source, '| AM:', rc.schedule?.am?.length, '| PM:', rc.schedule?.pm?.length);
  const safeRoutine = await api('/routine/check', { method: 'POST', token, body: { items: ['Hyaluronic Acid', 'Niacinamide', 'Ceramides', 'Sunscreen'] } });
  check('safe routine has no conflicts', safeRoutine.status === 200 && safeRoutine.json.conflicts.length === 0);
  const emptyRoutine = await api('/routine/check', { method: 'POST', token, body: { items: [] } });
  check('empty routine 400', emptyRoutine.status === 400);

  console.log('\n[products]');
  for (const skinType of ['oily', 'dry', 'combination', 'normal', 'sensitive']) {
    const rec = await api(`/products/recommend?skinType=${skinType}&maxBudget=500`);
    check(`recommend ${skinType} <₹500 returns products`, rec.status === 200 && rec.json.products?.length >= 3, JSON.stringify(rec.json).slice(0, 200));
    if (skinType === 'oily') {
      console.log('   top oily picks:', rec.json.products.slice(0, 4).map((p) => `${p.name} (₹${p.priceINR}, ${p.matchScore})`).join(' | '));
      check('all within budget', rec.json.products.every((p) => p.priceINR <= 500));
      check('whyThisProduct present', rec.json.products.every((p) => typeof p.whyThisProduct === 'string' && p.whyThisProduct.length > 40));
    }
  }
  const recConcern = await api('/products/recommend?skinType=combination&maxBudget=300&concern=acne');
  check('budget + concern filter', recConcern.status === 200 && recConcern.json.products.length > 0 && recConcern.json.products.every((p) => p.priceINR <= 300));
  const allProducts = await api('/products');
  check('catalogue 30+ products', allProducts.status === 200 && allProducts.json.count >= 30, `count=${allProducts.json.count}`);

  console.log('\n[logs]');
  const today = new Date().toISOString().slice(0, 10);
  const postLog = await api('/logs', { method: 'POST', token, body: { date: today, waterLiters: 2.5, sleepHours: 7.5, junkFoodLevel: 2, stressLevel: 2, periodDay: false, newProductUsed: 'Niacinamide serum', breakoutSeverity: 2 } });
  check('post daily log', postLog.status === 201 || postLog.status === 200, JSON.stringify(postLog.json).slice(0, 200));
  const postLog2 = await api('/logs', { method: 'POST', token, body: { date: today, waterLiters: 3, sleepHours: 8, junkFoodLevel: 1, stressLevel: 2, periodDay: false, newProductUsed: '', breakoutSeverity: 1 } });
  check('upsert same day', postLog2.status === 200 && postLog2.json.updated === true && postLog2.json.log._id === postLog.json.log._id);
  const badLog = await api('/logs', { method: 'POST', token, body: { waterLiters: 99, sleepHours: 7, junkFoodLevel: 9, stressLevel: 1, breakoutSeverity: 1 } });
  check('log validation 400', badLog.status === 400);
  const logs = await api('/logs?days=30', { token });
  check('get logs', logs.status === 200 && logs.json.logs.length >= 20, `len=${logs.json.logs.length}`);
  const insights = await api('/logs/insights?days=30', { token });
  check('insights generated', insights.status === 200 && insights.json.hasEnoughData === true && insights.json.insights.length > 0, JSON.stringify(insights.json).slice(0, 300));
  console.log('   insights source:', insights.json.source);
  console.log('   insights:', insights.json.insights?.slice(0, 3).map((s) => `\n     • ${s}`).join(''));
  console.log('   correlations:', insights.json.correlations?.map((c) => `${c.factor}:${c.strength}/${c.direction}`).join(', '));
  const newUserInsights = await api('/logs/insights', { token: reg.json.token });
  check('insights handles sparse data', newUserInsights.status === 200 && newUserInsights.json.hasEnoughData === false);

  console.log('\n[questions]');
  const qList = await api('/questions', { token });
  check('list seeded questions', qList.status === 200 && qList.json.questions.length >= 6, `total=${qList.json.total}`);
  check('no userId leaked in list', qList.json.questions.every((q) => q.userId === undefined));
  const newQ = await api('/questions', { method: 'POST', token, body: { title: 'How do I fade acne marks quickly?', body: 'I have many dark marks on my cheeks after acne. Which ingredient should I use?' } });
  check('create question with instant aiAnswer', newQ.status === 201 && newQ.json.question?.aiAnswer?.length > 60, JSON.stringify(newQ.json).slice(0, 300));
  const qid = newQ.json.question?.id;
  console.log('   alias:', newQ.json.question?.alias, '| aiSource:', newQ.json.question?.aiSource);
  const detailQ = await api(`/questions/${qid}`, { token });
  check('question detail isOwner', detailQ.status === 200 && detailQ.json.question.isOwner === true);
  const reply = await api(`/questions/${qid}/replies`, { method: 'POST', token, body: { body: 'Niacinamide and sunscreen worked for me!' } });
  check('add reply', reply.status === 201 && reply.json.question.replies.length === 1);
  const patch = await api(`/questions/${qid}`, { method: 'PATCH', token, body: { title: 'How do I fade acne marks fast?' } });
  check('patch own question', patch.status === 200 && patch.json.question.title === 'How do I fade acne marks fast?');
  const otherPatch = await api(`/questions/${qid}`, { method: 'PATCH', token: reg.json.token, body: { title: 'Hacked title' } });
  check('cannot patch others question 403', otherPatch.status === 403);
  const searchQ = await api('/questions?search=acne&limit=5', { token });
  check('search questions', searchQ.status === 200 && searchQ.json.questions.length >= 1);
  const delQ = await api(`/questions/${qid}`, { method: 'DELETE', token });
  check('delete own question', delQ.status === 200 && delQ.json.ok === true);

  console.log('\n[admin]');
  const adminDenied = await api('/admin/analytics', { token });
  check('non-admin gets 403', adminDenied.status === 403);
  const analytics = await api('/admin/analytics', { token: adminToken });
  check('admin analytics 200', analytics.status === 200 && analytics.json.totals?.users >= 25, JSON.stringify(analytics.json).slice(0, 300));
  check('aggregation: issues by city', Array.isArray(analytics.json.issuesByCity) && analytics.json.issuesByCity.length >= 3);
  check('aggregation: issues by age group', Array.isArray(analytics.json.issuesByAgeGroup) && analytics.json.issuesByAgeGroup.length >= 3);
  check('aggregation: skin type distribution', Array.isArray(analytics.json.skinTypeDistribution) && analytics.json.skinTypeDistribution.length >= 3);
  console.log('   totals:', JSON.stringify(analytics.json.totals));
  console.log('   top cities:', analytics.json.issuesByCity.slice(0, 3).map((c) => `${c.city}(${c.total}: A${c.acne} O${c.oiliness} D${c.dryness})`).join(' | '));

  console.log('\n[moles]');
  // Unique spot name per run so leftover logs from earlier runs never break the baseline check.
  const moleSpot = `Left cheek ${Date.now().toString().slice(-7)}`;
  const moleForm1 = new FormData();
  const moleA = await makeMoleJpeg({ spotRadius: 26 });
  moleForm1.append('image', new Blob([moleA], { type: 'image/jpeg' }), 'mole1.jpg');
  moleForm1.append('bodyLocation', moleSpot);
  moleForm1.append('estimatedDiameterMm', '4');
  moleForm1.append('notes', 'First photo');
  const mole1 = await api('/moles', { method: 'POST', token, form: moleForm1 });
  check('mole baseline upload', mole1.status === 201 && mole1.json.log?.comparison?.alertLevel === 'baseline', JSON.stringify(mole1.json).slice(0, 500));
  console.log('   metrics1:', JSON.stringify(mole1.json.log?.metrics), '| source:', mole1.json.log?.aiSource);
  check('disclaimer present', /not a medical diagnosis/i.test(mole1.json.disclaimer || ''));
  const moleForm2 = new FormData();
  const moleB = await makeMoleJpeg({ spotRadius: 38, jagged: true, offsetX: 6 });
  moleForm2.append('image', new Blob([moleB], { type: 'image/jpeg' }), 'mole2.jpg');
  moleForm2.append('bodyLocation', moleSpot);
  moleForm2.append('estimatedDiameterMm', '6');
  const mole2 = await api('/moles', { method: 'POST', token, form: moleForm2 });
  check('mole second upload compared', mole2.status === 201 && mole2.json.log?.comparison?.areaChangePct !== null, JSON.stringify(mole2.json).slice(0, 500));
  console.log('   metrics2:', JSON.stringify(mole2.json.log?.metrics));
  console.log('   comparison:', JSON.stringify(mole2.json.log?.comparison));
  check('mole alert/watch triggered on growth', ['watch', 'alert'].includes(mole2.json.log?.comparison?.alertLevel));
  const molesList = await api('/moles', { token });
  check('mole history', molesList.status === 200 && molesList.json.logs.length >= 2);
  const moleDel = await api(`/moles/${mole2.json.log._id}`, { method: 'DELETE', token });
  check('delete mole log', moleDel.status === 200);
  // Clean up the baseline photo too so repeated runs stay tidy.
  await api(`/moles/${mole1.json.log._id}`, { method: 'DELETE', token });

  console.log('\n[gujarati assistant]');
  const guj = await api('/assistant/gujarati', { method: 'POST', token, body: { transcript: 'મને ખીલ થાય છે, શું કરવું?' } });
  check('gujarati reply in Gujarati script', guj.status === 200 && /[\u0A80-\u0AFF]/.test(guj.json.reply || ''), JSON.stringify(guj.json));
  console.log('   reply:', guj.json.reply, '| source:', guj.json.source);
  const gujEmpty = await api('/assistant/gujarati', { method: 'POST', token, body: { transcript: '' } });
  check('empty transcript 400', gujEmpty.status === 400);

  const eng = await api('/assistant/chat', { method: 'POST', token, body: { transcript: 'I have acne, what should I do?', language: 'english' } });
  const engReply = eng.json.reply || '';
  check(
    'english reply in English only',
    eng.status === 200 &&
      (engReply.match(/[A-Za-z]/g) || []).length >= 40 &&
      !/[\u0A80-\u0AFF]/.test(engReply) &&
      eng.json.language === 'english',
    JSON.stringify(eng.json)
  );
  console.log('   reply:', eng.json.reply, '| source:', eng.json.source, '| language:', eng.json.language);
  const engFromGujarati = await api('/assistant/chat', { method: 'POST', token, body: { transcript: 'મને ખીલ થાય છે', language: 'english' } });
  const engFromGujaratiReply = engFromGujarati.json.reply || '';
  check(
    'english mode answers Gujarati input in English',
    engFromGujarati.status === 200 &&
      (engFromGujaratiReply.match(/[A-Za-z]/g) || []).length >= 40 &&
      !/[\u0A80-\u0AFF]/.test(engFromGujaratiReply),
    JSON.stringify(engFromGujarati.json)
  );
  const badLang = await api('/assistant/chat', { method: 'POST', token, body: { transcript: 'hello', language: 'french' } });
  check('unsupported language 400', badLang.status === 400);

  console.log(`\n========== SMOKE RESULT: ${passed} passed, ${failed} failed ==========\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('SMOKE CRASHED:', err);
  process.exit(2);
});
