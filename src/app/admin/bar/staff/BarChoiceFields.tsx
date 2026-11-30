export type BarOption = { id: string; name: string };

/** Which bars a new or promoted person works at. Both are ticked by default. */
export default function BarChoiceFields({ bars, idPrefix }: { bars: BarOption[]; idPrefix: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="studio-field-label">Works at</legend>
      {bars.map((b) => (
        <label key={b.id} htmlFor={`${idPrefix}-${b.id}`} className="flex min-h-[44px] items-center gap-3 text-[15px] text-paper">
          <input id={`${idPrefix}-${b.id}`} type="checkbox" name="business_ids" value={b.id} defaultChecked className="h-5 w-5" />
          {b.name}
        </label>
      ))}
    </fieldset>
  );
}
