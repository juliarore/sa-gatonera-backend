import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = [
  'cats',
  'characteristics',
  'cat_images',
  'contact_requests',
  'adoption_requests',
];
const COLUMNS = ['created_at', 'updated_at'];

export class UseTimestamptzForAuditDates1795960930691 implements MigrationInterface {
  name = 'UseTimestamptzForAuditDates1795960930691';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      for (const column of COLUMNS) {
        await queryRunner.query(
          `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE TIMESTAMP WITH TIME ZONE USING "${column}" AT TIME ZONE 'UTC'`,
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      for (const column of COLUMNS) {
        await queryRunner.query(
          `ALTER TABLE "${table}" ALTER COLUMN "${column}" TYPE TIMESTAMP WITHOUT TIME ZONE USING "${column}" AT TIME ZONE 'UTC'`,
        );
      }
    }
  }
}
