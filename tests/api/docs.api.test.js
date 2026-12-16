// HTTP tests of the Week 15 documentation endpoints.
const { app, request } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

test('GET /openapi.json is an OpenAPI 3 document with the package version', async () => {
  const res = await request(app).get('/api/v1/openapi.json');
  expect(res.status).toBe(200);
  expect(res.body.openapi).toMatch(/^3\./);
  expect(res.body.info.version).toBe(require('../../package.json').version);
});

test('every documented operation has a summary and at least one response', async () => {
  const { body } = await request(app).get('/api/v1/openapi.json');
  const operations = Object.entries(body.paths).flatMap(([url, item]) => Object.entries(item)
    .filter(([verb]) => ['get', 'post', 'put', 'patch', 'delete'].includes(verb))
    .map(([verb, op]) => ({ name: `${verb.toUpperCase()} ${url}`, op })));
  expect(operations.length).toBeGreaterThanOrEqual(15);
  operations.forEach(({ name, op }) => {
    expect({ name, summary: Boolean(op.summary) }).toEqual({ name, summary: true });
    expect(op.tags).toEqual(expect.arrayContaining([expect.any(String)]));
    expect(op).toHaveProperty('security');
    expect(Object.keys(op.responses || {}).length).toBeGreaterThan(0);
    if (op.requestBody) {
      Object.values(op.requestBody.content).forEach((mediaType) => {
        expect(mediaType.example).toBeDefined();
      });
    }
  });
});

test('documented limits match the list and id validators', async () => {
  const { body } = await request(app).get('/api/v1/openapi.json');
  expect(body.components.parameters.Limit.schema).toMatchObject({
    minimum: 1,
    maximum: 50,
    default: 10,
  });
  expect(body.components.parameters.SetId.schema).toMatchObject({
    minimum: 1,
    maximum: 2147483647,
  });
  expect(body.components.parameters.ClueId.schema).toMatchObject({
    minimum: 1,
    maximum: 2147483647,
  });
  const { schemas } = body.components;
  expect(schemas.User.required).toEqual(expect.arrayContaining([
    'id', 'school_id', 'full_name', 'email', 'role', 'created_at',
  ]));
  expect(schemas.QuestionSet.required).toEqual(expect.arrayContaining([
    'id', 'name', 'host_id', 'cover', 'created_at',
  ]));
  expect(schemas.Clue.required).toEqual(expect.arrayContaining([
    'id', 'set_id', 'direction', 'start_row', 'start_col', 'clue_text', 'answer_text', 'answer_length',
  ]));
  expect(schemas.Session.required).toEqual(expect.arrayContaining([
    'code', 'status', 'set_id', 'host_id', 'shareable_link', 'started_at', 'ended_at', 'created_at',
  ]));
});

test('GET /docs/ shows Swagger UI', async () => {
  const res = await request(app).get('/api/v1/docs/');
  expect(res.status).toBe(200);
  expect(res.text).toMatch(/swagger/i);
});
