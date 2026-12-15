export default function LegacyStockConfirmation() {
  return (
    <label className="flex items-start gap-2 text-[14px] text-paper">
      <input type="checkbox" name="confirm_legacy_stock" value="yes" required />
      Leave older units for a shelf check. Restore only units the till recorded taking out.
    </label>
  );
}
