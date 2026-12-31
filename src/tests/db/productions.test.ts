// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ids, seed } from './fixtures';
import { createDatabase, runAs, runSequenceAs } from './harness';

const { users, orgA, orgB, locations, equipment, crewMembers } = ids;

function create(options: {
  name?: string;
  locationIds?: string[];
  crewIds?: string[];
  equipmentIds?: string[];
  organization?: string;
  starts?: string;
  ends?: string;
}) {
  const array = (values: string[]) =>
    values.length === 0
      ? `array[]::uuid[]`
      : `array[${values.map((v) => `'${v}'`).join(',')}]::uuid[]`;
  return `select public.create_production(
    '${options.organization ?? orgA}', '${options.name ?? 'New Production'}', 'About it', 'planning',
    '${options.starts ?? '2027-03-01'}', '${options.ends ?? '2027-03-10'}',
    ${array(options.locationIds ?? [])}, ${array(options.crewIds ?? [])}, ${array(options.equipmentIds ?? [])}) as id`;
}

let db: PGlite;

beforeAll(async () => {
  db = await createDatabase();
  await seed(db);
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe('creating a production', () => {
  it('creates it together with its locations, crew and equipment', async () => {
    const [created, locationLinks, crewLinks, equipmentLinks] = await runSequenceAs(
      db,
      users.producer,
      [
        create({
          locationIds: [locations.l1, locations.l2],
          crewIds: [crewMembers.cm1],
          equipmentIds: [equipment.camera, equipment.sound],
        }),
        `select count(*)::int as n from public.production_locations where production_id = (select id from public.productions where name = 'New Production')`,
        `select count(*)::int as n from public.production_crew where production_id = (select id from public.productions where name = 'New Production')`,
        `select count(*)::int as n from public.production_equipment where production_id = (select id from public.productions where name = 'New Production')`,
      ],
    );
    expect(created?.ok).toBe(true);
    expect(locationLinks?.rows[0]?.n).toBe(2);
    expect(crewLinks?.rows[0]?.n).toBe(1);
    expect(equipmentLinks?.rows[0]?.n).toBe(2);
  });

  it('records who created it', async () => {
    const [, creator] = await runSequenceAs(db, users.owner, [
      create({ name: 'Owned' }),
      `select created_by from public.productions where name = 'Owned'`,
    ]);
    expect(creator?.rows[0]?.created_by).toBe(users.owner);
  });

  it('works with no links at all', async () => {
    expect((await runAs(db, users.owner, create({}))).ok).toBe(true);
  });

  it.each(['leadCamera', 'crew1', 'viewer', 'stranger'] as const)(
    'is refused for %s',
    async (actor) => {
      const outcome = await runAs(db, users[actor], create({}));
      expect(outcome.ok).toBe(false);
    },
  );

  it('is refused for another organisation', async () => {
    const outcome = await runAs(db, users.owner, create({ organization: orgB }));
    expect(outcome.ok).toBe(false);
  });

  it('leaves nothing behind when a link points at another organisation', async () => {
    const [failed] = await runSequenceAs(db, users.producer, [
      create({ name: 'Half Made', locationIds: [locations.lb] }),
    ]);
    expect(failed?.ok).toBe(false);
    const after = await db.query(`select id from public.productions where name = 'Half Made'`);
    expect(after.rows).toEqual([]);
  });

  it('refuses an active duplicate name', async () => {
    const outcome = await runAs(db, users.producer, create({ name: 'harbour lights' }));
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toMatch(/duplicate key/);
  });

  it('refuses dates that run backwards', async () => {
    const outcome = await runAs(
      db,
      users.producer,
      create({ starts: '2027-03-10', ends: '2027-03-01' }),
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.error).toMatch(/check constraint/);
  });
});

describe('production links', () => {
  it('are readable by anyone who can read the production, and by no one else', async () => {
    await db.exec(`insert into public.production_locations (organization_id, production_id, location_id)
      values ('${orgA}', '${ids.productions.p1}', '${locations.l1}')`);
    const count = async (user: string) =>
      (await runAs(db, user, 'select * from public.production_locations')).rows.length;
    expect(await count(users.owner)).toBe(1);
    expect(await count(users.viewer)).toBe(1);
    expect(await count(users.crew1)).toBe(1);
    expect(await count(users.crew2)).toBe(0);
    expect(await count(users.ownerB)).toBe(0);
  });

  it('can only be changed by owners and producers', async () => {
    const change = (user: string) =>
      runAs(
        db,
        user,
        `delete from public.production_locations where production_id = '${ids.productions.p1}'`,
      );
    expect((await change(users.leadCamera)).affected).toBe(0);
    expect((await change(users.crew1)).affected).toBe(0);
    expect((await change(users.producer)).affected).toBe(1);
  });
});

describe('locations', () => {
  it('record when they last changed', async () => {
    await db.exec(`select pg_sleep(0.01)`);
    const before = await db.query<{ updated_at: string }>(
      `select updated_at from public.locations where id = '${locations.l3}'`,
    );
    await db.exec(`select pg_sleep(0.01)`);
    await db.exec(
      `update public.locations set notes = 'gate code 1234' where id = '${locations.l3}'`,
    );
    const after = await db.query<{ updated_at: string }>(
      `select updated_at from public.locations where id = '${locations.l3}'`,
    );
    expect(new Date(after.rows[0]?.updated_at ?? 0).getTime()).toBeGreaterThan(
      new Date(before.rows[0]?.updated_at ?? 0).getTime(),
    );
  });
});
