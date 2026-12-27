const test = require('node:test'), assert = require('node:assert/strict');
const {cloudConfiguration, awaitDatabase} = require('./cloud-start.cjs');
const env = {
  FJCJ_PUBLIC_ORIGIN:'https://teaching.example.edu',
  FJCJ_DB_HOST:'mariadb.internal', FJCJ_DB_NAME:'classroom',
  FJCJ_DB_USER:'classroom', FJCJ_DB_PASSWORD:'test-db-password-1234',
  FJCJ_ADMIN_PASSWORD:'test-admin-password-1234',
  FJCJ_JWT_SECRET:'test-session-secret-example-only-012345678901234567890',
  FJCJ_DATA_DIR:'/data', PORT:'8080'
};
test('uses original app config, dedicated database, exact origin, persistent paths', () => {
  const c = cloudConfiguration(env);
  assert.deepEqual(c.config.origins, ['https://teaching.example.edu']);
  assert.equal(c.db.host, 'mariadb.internal');
  assert.equal(c.db.user, 'classroom');
  assert.equal(c.db.timezone, 'Z');
  assert.equal(c.config.webPort,443);
  assert.equal(c.config.attachmentDir,'/data/uploads');
  assert.equal(c.config.teachingMediaRoot,'/data/teaching-media');
});
test('host-provided domain and explicit loopback development origin', () => {
  const c = cloudConfiguration({...env,FJCJ_PUBLIC_ORIGIN:'',RAILWAY_PUBLIC_DOMAIN:'classroom.example.com'});
  assert.equal(c.origin,'https://classroom.example.com');
  assert.equal(cloudConfiguration({...env,FJCJ_PUBLIC_ORIGIN:'http://localhost:8080'}).origin,'http://localhost:8080');
});
test('rejects unsafe origins, missing credentials, root, weak/reused secrets, bad ports and ephemeral relative paths', () => {
  for (const patch of [
    {FJCJ_PUBLIC_ORIGIN:'http://example.com'}, {FJCJ_PUBLIC_ORIGIN:'https://example.com/path'},
    {FJCJ_PUBLIC_ORIGIN:'https://user:pass@example.com'}, {FJCJ_DB_HOST:''},
    {FJCJ_DB_USER:'root'}, {FJCJ_DB_PASSWORD:'weak'}, {FJCJ_JWT_SECRET:'weak'},
    {FJCJ_ADMIN_PASSWORD:env.FJCJ_DB_PASSWORD}, {PORT:'8083'}, {FJCJ_DB_PORT:'0'},
    {FJCJ_DATA_DIR:'relative'}, {FJCJ_DATA_DIR:'/'}, {FJCJ_DB_NAME:'bad.name'}
  ]) assert.throws(() => cloudConfiguration({...env,...patch}));
});
test('retries transient database readiness only, fails closed on invalid credentials', async () => {
  let calls=0, sleeps=0;
  const pool={query:async()=>{if(++calls<3)throw Object.assign(new Error(),{code:'ECONNREFUSED'});}};
  await awaitDatabase(pool,3,async()=>{sleeps++});
  assert.equal(calls,3);assert.equal(sleeps,2);
  await assert.rejects(awaitDatabase({query:async()=>{throw Object.assign(new Error(),{code:'ER_ACCESS_DENIED_ERROR'});}},3,async()=>{throw new Error('must not retry');}),{code:'ER_ACCESS_DENIED_ERROR'});
});
