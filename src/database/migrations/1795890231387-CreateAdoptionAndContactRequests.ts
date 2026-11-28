import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAdoptionAndContactRequests1795890231387 implements MigrationInterface {
    name = 'CreateAdoptionAndContactRequests1795890231387'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."contact_requests_subject_enum" AS ENUM('adoption', 'foster', 'volunteering', 'membership', 'collaboration', 'other')`);
        await queryRunner.query(`CREATE TYPE "public"."contact_requests_status_enum" AS ENUM('pending', 'in_progress', 'closed')`);
        await queryRunner.query(`CREATE TABLE "contact_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "first_name" character varying NOT NULL, "last_name" character varying, "email" character varying NOT NULL, "subject" "public"."contact_requests_subject_enum" NOT NULL, "message" text NOT NULL, "status" "public"."contact_requests_status_enum" NOT NULL DEFAULT 'pending', "internal_notes" text, "privacy_accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_5fc5cfa569e4e66051c6acde3b9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_e7a216b9fbcafa08b71d1eef61" ON "contact_requests"  ("status") `);
        await queryRunner.query(`CREATE INDEX "IDX_f3b14f5e82b22dbda1863bf205" ON "contact_requests"  ("created_at") `);
        await queryRunner.query(`CREATE TYPE "public"."adoption_requests_willing_to_install_protections_enum" AS ENUM('yes', 'no', 'wants_advice')`);
        await queryRunner.query(`CREATE TYPE "public"."adoption_requests_status_enum" AS ENUM('pending', 'in_progress', 'accepted', 'rejected', 'closed')`);
        await queryRunner.query(`CREATE TABLE "adoption_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "reference_number" character varying NOT NULL, "cat_id" uuid NOT NULL, "first_name" character varying NOT NULL, "last_name" character varying, "email" character varying NOT NULL, "phone" character varying NOT NULL, "postal_code" character varying NOT NULL, "town" character varying NOT NULL, "message" text, "has_other_animals" boolean NOT NULL, "other_animals_details" text, "has_children" boolean NOT NULL, "children_details" text, "has_allergies" boolean NOT NULL, "family_agrees" boolean NOT NULL, "has_cat_experience" boolean NOT NULL, "has_window_protections" boolean NOT NULL, "willing_to_install_protections" "public"."adoption_requests_willing_to_install_protections_enum", "status" "public"."adoption_requests_status_enum" NOT NULL DEFAULT 'pending', "internal_notes" text, "privacy_accepted_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_699efe5124b01e5c9a65d35829b" UNIQUE ("reference_number"), CONSTRAINT "PK_b62df67d1dc523ee76efc9793b0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_fdca45ecc83b885e189a93dac5" ON "adoption_requests"  ("cat_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_105f099003adca9862782694c6" ON "adoption_requests"  ("status") `);
        await queryRunner.query(`CREATE INDEX "IDX_b9a4dd30e91fad6d8f53c30da6" ON "adoption_requests"  ("created_at") `);
        await queryRunner.query(`ALTER TABLE "adoption_requests" ADD CONSTRAINT "FK_fdca45ecc83b885e189a93dac53" FOREIGN KEY ("cat_id") REFERENCES "cats"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`CREATE SEQUENCE "public"."adoption_requests_reference_seq" START WITH 1 INCREMENT BY 1`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP SEQUENCE "public"."adoption_requests_reference_seq"`);
        await queryRunner.query(`ALTER TABLE "adoption_requests" DROP CONSTRAINT "FK_fdca45ecc83b885e189a93dac53"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b9a4dd30e91fad6d8f53c30da6"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_105f099003adca9862782694c6"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_fdca45ecc83b885e189a93dac5"`);
        await queryRunner.query(`DROP TABLE "adoption_requests"`);
        await queryRunner.query(`DROP TYPE "public"."adoption_requests_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."adoption_requests_willing_to_install_protections_enum"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f3b14f5e82b22dbda1863bf205"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e7a216b9fbcafa08b71d1eef61"`);
        await queryRunner.query(`DROP TABLE "contact_requests"`);
        await queryRunner.query(`DROP TYPE "public"."contact_requests_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."contact_requests_subject_enum"`);
    }

}
