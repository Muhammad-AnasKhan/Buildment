-- An organisation can issue certificates for its own courses, in its own name.
ALTER TABLE "OrganizationPolicy" ADD COLUMN "certificatesEnabled" BOOLEAN NOT NULL DEFAULT false;

-- The issuing organisation's name, saved when the certificate is issued. Null on older certificates.
ALTER TABLE "Certificate" ADD COLUMN "organization" TEXT;

-- The issuing organisation's id when issued by an academy. Null on platform and older certificates.
ALTER TABLE "Certificate" ADD COLUMN "organizationId" TEXT;
