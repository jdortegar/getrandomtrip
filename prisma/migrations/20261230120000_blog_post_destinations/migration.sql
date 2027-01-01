-- AlterTable
ALTER TABLE "blog_posts" ADD COLUMN "destinations" JSONB NOT NULL DEFAULT '[]';
