import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddContactRequestReferenceNumber1795980000000 implements MigrationInterface {
  name = 'AddContactRequestReferenceNumber1795980000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE SEQUENCE "public"."contact_requests_reference_seq" START WITH 1 INCREMENT BY 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_requests" ADD "reference_number" character varying`,
    );
    await queryRunner.query(
      `UPDATE "contact_requests" AS "request" SET "reference_number" = 'CT-' || lpad("numbered"."position"::text, greatest(4, length("numbered"."position"::text)), '0') FROM (SELECT "id", row_number() OVER (ORDER BY "created_at", "id") AS "position" FROM "contact_requests") AS "numbered" WHERE "request"."id" = "numbered"."id"`,
    );
    await queryRunner.query(
      `SELECT setval('"public"."contact_requests_reference_seq"', greatest(count(*), 1), count(*) > 0) FROM "contact_requests"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_requests" ALTER COLUMN "reference_number" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_requests" ADD CONSTRAINT "UQ_9866afde0d16f16a128dd999c7e" UNIQUE ("reference_number")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "contact_requests" DROP CONSTRAINT "UQ_9866afde0d16f16a128dd999c7e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "contact_requests" DROP COLUMN "reference_number"`,
    );
    await queryRunner.query(
      `DROP SEQUENCE "public"."contact_requests_reference_seq"`,
    );
  }
}
