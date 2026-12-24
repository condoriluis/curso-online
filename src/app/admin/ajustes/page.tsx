import { requireAdmin } from "@/modules/auth/session";
import { settings } from "@/modules/sales/queries";
import { canSell } from "@/modules/sales/settings";
import { SettingsForm } from "@/ui/sales/admin";
import { QrForm } from "@/ui/sales/buttons";
import { Notice, PageTitle } from "@/ui/kit";

export const metadata = { title: "Ajustes de cobro" };

export default async function Settings() {
  await requireAdmin("/admin/ajustes");
  const { qrId, ...rest } = await settings();
  return (
    <div className="space-y-12">
      <div><PageTitle title="Cobros">Se cobra en bolivianos, con QR o transferencia. Verás cada comprobante antes de dar acceso.</PageTitle>
        {!canSell({ qrId, ...rest }) && <Notice ok={false}>Las compras están cerradas. Sube un QR o completa banco, número de cuenta y titular para abrirlas.</Notice>}</div>
      <section><h2 className="mb-4 text-2xl">QR de cobro</h2><QrForm key={qrId} qr={qrId} /></section>
      <SettingsForm initial={rest} />
    </div>
  );
}
