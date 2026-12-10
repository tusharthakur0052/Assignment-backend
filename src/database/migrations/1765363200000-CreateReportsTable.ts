import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReportsTable1765363200000 implements MigrationInterface {
  name = 'CreateReportsTable1765363200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "report_format_enum" AS ENUM ('CSV', 'PDF')
    `);
    await queryRunner.query(`
      CREATE TYPE "report_status_enum" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')
    `);
    await queryRunner.query(`
      CREATE TABLE "reports" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(255) NOT NULL,
        "format" "report_format_enum" NOT NULL,
        "status" "report_status_enum" NOT NULL DEFAULT 'PENDING',
        "storage_type" character varying(20) NOT NULL DEFAULT 'LOCAL',
        "file_path" text,
        "file_name" character varying(255),
        "mime_type" character varying(100),
        "error_message" text,
        "retry_count" integer NOT NULL DEFAULT 0,
        "filters" jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "completed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_reports_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_reports_created_at" ON "reports" ("created_at" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_reports_created_at"`);
    await queryRunner.query(`DROP TABLE "reports"`);
    await queryRunner.query(`DROP TYPE "report_status_enum"`);
    await queryRunner.query(`DROP TYPE "report_format_enum"`);
  }
}
