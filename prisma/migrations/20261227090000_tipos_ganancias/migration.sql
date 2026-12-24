-- Aparte de la migración siguiente: un valor nuevo no se puede usar en la misma transacción que lo crea.
ALTER TYPE "UploadKind" ADD VALUE 'LOGO';
ALTER TYPE "LedgerType" ADD VALUE 'SUBSCRIPTION';
ALTER TYPE "LedgerType" ADD VALUE 'PAYOUT';
ALTER TYPE "LedgerType" ADD VALUE 'ADJUSTMENT';
