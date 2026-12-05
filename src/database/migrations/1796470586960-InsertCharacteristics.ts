import { MigrationInterface, QueryRunner } from 'typeorm';

// A copy of the seed values on purpose: a migration must not change when the seed does.
const CHARACTERISTICS: [code: string, masculine: string, feminine: string][] = [
  ['affectionate', 'Carinyós', 'Carinyosa'],
  ['sociable', 'Sociable', 'Sociable'],
  ['independent', 'Independent', 'Independent'],
  ['playful', 'Juganer', 'Juganera'],
  ['curious', 'Curiós', 'Curiosa'],
  ['shy', 'Tímid', 'Tímida'],
  ['mischievous', 'Entremaliat', 'Entremaliada'],
  ['docile', 'Dòcil', 'Dòcil'],
  ['dominant', 'Dominant', 'Dominant'],
  ['submissive', 'Submís', 'Submisa'],
  ['territorial', 'Territorial', 'Territorial'],
  ['fearful', 'Poregós', 'Poregosa'],
];

export class InsertCharacteristics1796470586960 implements MigrationInterface {
  name = 'InsertCharacteristics1796470586960';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const characteristic of CHARACTERISTICS) {
      await queryRunner.query(
        `INSERT INTO "characteristics" ("code", "label_masculine", "label_feminine") VALUES ($1, $2, $3) ON CONFLICT ("code") DO NOTHING`,
        characteristic,
      );
    }
  }

  // Nothing is deleted: some rows may predate this migration or be assigned to cats.
  public async down(): Promise<void> {}
}
