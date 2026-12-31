import React, { useState } from "react";
import { ChevronRight, PackagePlus, History, Package, AlertTriangle, Trash2, Save, CalendarClock, AlertOctagon } from "lucide-react";
import { RED_TEXT, TEAL, MUTE, Sheet, Field, Input, PrimaryButton, FAINT, fmtNaira, fmtDate, EmptyState, RED, TEAL_TEXT, WHITE, INK, SURFACE, SUBTLE, LINE, SHADOW_CHIP, SHADOW_TRACK, UNITS, daysUntil, EXPIRY_WARNING_DAYS, TopBar, Card, FAB, useMore, Select, ToggleRow, GhostButton, ErrorBanner, SearchBar, cleanPhone } from "../ui.jsx";
import { api } from "../api";
import { showSaved } from "../lib/tapLock";
import { can } from "../utils/roles";

/* ----------------------------- Restock ----------------------------- */

function RestockSheet({ item, restocksCol, onClose }) {
  const [qty, setQty] = useState("");
  const [unitCost, setUnitCost] = useState(item.cost_price || "");
  const [supplier, setSupplier] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const q = Number(qty);
    if (!q || q <= 0) { setError("Enter a valid quantity"); return; }
    setBusy(true);
    try {
      await restocksCol.create({ itemId: item.id, qtyAdded: q, unitCost: unitCost || null, supplier });
      onClose();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <Sheet title={`Restock ${item.name}`} onClose={onClose}>
      <div style={{ fontSize: 12.5, color: MUTE, marginBottom: 10 }}>Current stock: {item.quantity} {item.unit}</div>
      <Field label={`Quantity received (${item.unit})`}><Input type="number" value={qty} onChange={(e) => { setQty(e.target.value); setError(""); }} placeholder="0" autoFocus /></Field>
      <Field label="Unit cost (₦, optional)"><Input type="number" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="0" /></Field>
      <Field label="Supplier (optional)"><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. MedPlus Distributors" /></Field>
      {error && <div style={{ color: RED_TEXT, fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{error}</div>}
      <PrimaryButton onClick={submit} color={TEAL} disabled={busy}><PackagePlus size={16} /> {busy ? "Saving..." : "Confirm restock"}</PrimaryButton>
    </Sheet>
  );
}

function RestockHistorySheet({ restocks, col, onClose }) {
  return (
    <Sheet title="Restock log" onClose={onClose}>
      {restocks.length === 0 ? (
        <EmptyState col={col} icon={<History size={36} />} text="No restocks recorded yet" />
      ) : (
        restocks.map((r) => (
          <div key={r.id} style={{ padding: "10px 0", borderTop: `1px solid #ebf4f4` }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{r.item_name}</div>
              <div style={{ fontSize: 11.5, color: FAINT }}>{fmtDate(r.date)}</div>
            </div>
            <div style={{ fontSize: 12.5, color: MUTE, marginTop: 3 }}>
              +{r.qty_added} {r.unit}{r.unit_cost ? ` \u00b7 ${fmtNaira(r.unit_cost)}/unit` : ""}{r.supplier ? ` \u00b7 ${r.supplier}` : ""}{r.created_by_name ? ` \u00b7 ${r.created_by_name}` : ""}
            </div>
          </div>
        ))
      )}
    </Sheet>
  );
}

/* ----------------------------- Inventory ----------------------------- */

export function Inventory({ inventoryCol, restocksCol, currentUser, summary }) {
  const { data: inventory, create, update, remove } = inventoryCol;
  const [tab, setTab] = useState("pharmacy"); // "pharmacy" | "consumables"
  const [query, setQuery] = useState("");
  const [showExpiring, setShowExpiring] = useState(false);
  const [showLow, setShowLow] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [showRestockHistory, setShowRestockHistory] = useState(false);
  const [restockFor, setRestockFor] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Pharmacy", quantity: "", unit: "tablets", reorderLevel: "", costPrice: "", sellingPrice: "", expiryDate: "", sellableOnline: false, requiresPrescription: false });

  const isPharmacy = (item) => (item.category || "").toLowerCase() === "pharmacy";
  const tabItems = inventory.filter((i) => tab === "pharmacy" ? isPharmacy(i) : !isPharmacy(i));
  const filtered = tabItems.filter((i) => i.name.toLowerCase().includes(query.toLowerCase()));
  const [shown, moreButton] = useMore(filtered, `${tab}|${query}`);
  const canAdd = can(currentUser, "stock.add");
  const canCorrect = can(currentUser, "stock.correct");
  const [adjust, setAdjust] = useState({ delta: "", reason: "" });
  const current = inventory.find((i) => i.id === sheet);

  const doAdjust = async () => {
    const delta = Number(adjust.delta);
    if (!delta || !adjust.reason.trim()) { setError("Enter a number (use a minus sign to take away) and a reason."); return; }
    setBusy(true); setError("");
    try {
      const r = await api.post(`/api/inventory/${sheet}/adjust`, { delta, reason: adjust.reason });
      await inventoryCol.refresh();
      setForm((f) => ({ ...f, quantity: r.quantity }));
      setAdjust({ delta: "", reason: "" });
      showSaved();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const openEdit = (item) => {
    setAdjust({ delta: "", reason: "" });
    setForm({
      name: item.name, category: item.category, quantity: item.quantity, unit: item.unit,
      reorderLevel: item.reorder_level, costPrice: item.cost_price, sellingPrice: item.selling_price,
      expiryDate: item.expiry_date ? item.expiry_date.slice(0, 10) : "",
      sellableOnline: !!item.sellable_online, requiresPrescription: !!item.requires_prescription,
    });
    setError(""); setSheet(item.id);
  };
  const openAdd = () => {
    const defaultCategory = tab === "pharmacy" ? "Pharmacy" : "Consumable";
    setForm({ name: "", category: defaultCategory, quantity: "", unit: "tablets", reorderLevel: "", costPrice: "", sellingPrice: "", expiryDate: "", sellableOnline: false, requiresPrescription: false });
    setError(""); setSheet("add");
  };

  const save = async () => {
    if (!form.name || form.quantity === "") return;
    setBusy(true);
    try {
      const body = { ...form, phone: form.phone ? cleanPhone(form.phone) : form.phone };
      const { quantity, ...details } = body; // the count is changed only by restock, dispensing or Adjust
      if (sheet === "add") await create(body);
      else await update(sheet, details);
      setSheet(null);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const removeItem = async (id) => {
    if (!window.confirm(`Remove "${current?.name || "this item"}" from stock? This can't be undone.`)) return;
    try { await remove(id); setSheet(null); } catch (e) { setError(e.message); }
  };

  const pharmacyCount = inventory.filter(isPharmacy).length;
  const consumablesCount = inventory.length - pharmacyCount;

  const TabBtn = ({ id, label, count }) => (
    <button onClick={() => { setTab(id); setQuery(""); }} style={{
      flex: 1, padding: "9px 0", fontWeight: 700, fontSize: 13.5, border: "none", cursor: "pointer",
      borderRadius: 10, transition: "all 0.15s",
      background: tab === id ? RED : "transparent",
      boxShadow: tab === id ? SHADOW_CHIP : "none",
      color: tab === id ? WHITE : MUTE,
    }}>
      {label} <span style={{ fontSize: 11, fontWeight: 600, opacity: 0.75 }}>({count})</span>
    </button>
  );

  const lowStock = summary?.lowStockItems || [];
  const expiring = summary?.expiringItems || [];

  return (
    <div style={{ padding: "0 16px calc(160px + env(safe-area-inset-bottom, 0px))" }}>
      <TopBar title="Stock" subtitle={inventoryCol.loaded ? `${inventory.length} items tracked` : "Loading..."} />
      <div style={{ marginTop: 12 }}>
        <div style={{ display: "flex", background: SURFACE, boxShadow: SHADOW_TRACK, borderRadius: 14, padding: 5, gap: 6, marginBottom: 12 }}>
          <TabBtn id="pharmacy" label="Pharmacy" count={pharmacyCount} />
          <TabBtn id="consumables" label="Consumables" count={consumablesCount} />
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 4, alignItems: "center" }}>
          <div style={{ flex: 1 }}><SearchBar value={query} onChange={setQuery} placeholder={`Search ${tab === "pharmacy" ? "pharmacy" : "consumables"}...`} /></div>
          <button onClick={() => setShowRestockHistory(true)} className="neu-press" aria-label="Restock history" title="Restock history" style={{ background: SURFACE, boxShadow: SHADOW_CHIP, color: MUTE, border: "none", borderRadius: 12, padding: "11px 14px", fontWeight: 700, fontSize: 13.5, cursor: "pointer", flexShrink: 0 }}><PackagePlus size={15} /></button>
        </div>

        {expiring.length > 0 && (
          <Card style={{ marginBottom: 12, border: `1.5px solid ${RED}33` }}>
            <button type="button" aria-expanded={showExpiring} onClick={() => setShowExpiring((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
              <CalendarClock size={16} color={RED} /><span style={{ fontWeight: 700, fontSize: 13.5, color: RED_TEXT }}>Expiring soon</span>
              <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: RED_TEXT }}>{expiring.length}</span>
              <ChevronRight size={16} color={FAINT} style={{ transform: showExpiring ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
            </button>
            {showExpiring && <div style={{ marginTop: 8 }}>
            {expiring.slice(0, 4).map((i) => (
              <div key={i.id} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 13, borderTop: "1px solid #FBEAEA" }}>
                <span>{i.name}</span><span style={{ fontWeight: 700, color: RED_TEXT }}>{i.daysLeft < 0 ? "Expired: pull from shelf" : `${i.daysLeft}d left`}</span>
              </div>
            ))}
            {expiring.length > 4 && <div style={{ fontSize: 12, color: TEAL_TEXT, fontWeight: 700, marginTop: 6 }}>+{expiring.length - 4} more</div>}
            </div>}
          </Card>
        )}
        {lowStock.length > 0 && (
          <Card style={{ marginBottom: 12, border: `1.5px solid ${RED}33` }}>
            <button type="button" aria-expanded={showLow} onClick={() => setShowLow((v) => !v)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
              <AlertTriangle size={16} color={RED} /><span style={{ fontWeight: 700, fontSize: 13.5, color: RED_TEXT }}>Low stock alert</span>
              <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, color: RED_TEXT }}>{lowStock.length}</span>
              <ChevronRight size={16} color={FAINT} style={{ transform: showLow ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
            </button>
            {showLow && <div style={{ marginTop: 8 }}>
            {lowStock.slice(0, 4).map((i) => (
              <div key={i.id} style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 13, borderTop: "1px solid #FBEAEA" }}>
                <span>{i.name}</span><span style={{ fontWeight: 700, color: RED_TEXT }}>{i.quantity} {i.unit} left</span>
              </div>
            ))}
            {lowStock.length > 4 && <div style={{ fontSize: 12, color: TEAL_TEXT, fontWeight: 700, marginTop: 6 }}>+{lowStock.length - 4} more</div>}
            </div>}
          </Card>
        )}
        {filtered.length === 0 ? (
          <EmptyState col={inventoryCol} icon={<Package size={40} />} text="No items yet" sub={`Tap + Add item to add ${tab === "pharmacy" ? "pharmacy stock" : "consumables"}`} />
        ) : (
          shown.map((item) => {
            const low = Number(item.quantity) <= Number(item.reorder_level || 0);
            const exp = daysUntil(item.expiry_date);
            const expired = exp !== null && exp < 0;
            const expiringSoon = exp !== null && exp >= 0 && exp <= EXPIRY_WARNING_DAYS;
            return (
              <Card key={item.id} flat style={{ marginBottom: 10, cursor: "pointer" }} onClickCapture={() => openEdit(item)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{item.name}</div>
                    <div style={{ fontSize: 12, color: FAINT, marginTop: 2 }}>{item.category} · updated {fmtDate(item.updated_at)}</div>
                    {item.sellable_online && <div style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10.5, fontWeight: 700, color: TEAL_TEXT, background: "#E7F5F5", padding: "2px 7px", borderRadius: 6, marginTop: 4 }}>Online{item.requires_prescription ? " \u00b7 Rx" : ""}</div>}
                    {(expired || expiringSoon) && <div style={{ fontSize: 11, color: RED_TEXT, fontWeight: 700, marginTop: 3, display: "flex", alignItems: "center", gap: 4 }}><AlertOctagon size={11} /> {expired ? "Expired" : `Expires in ${exp}d`}</div>}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: 700, color: low ? RED_TEXT : INK, fontSize: 15 }}>{item.quantity} <span style={{ fontSize: 11, color: FAINT, fontWeight: 500 }}>{item.unit}</span></div>
                    {low && <div style={{ fontSize: 10.5, color: RED_TEXT, fontWeight: 700 }}>Reorder now</div>}
                  </div>
                </div>
              </Card>
            );
          })
        )}
        {moreButton}
      </div>
      {canAdd && <FAB onClick={openAdd} label="Add item" />}

      {sheet && (
        <Sheet title={sheet === "add" ? "Add stock item" : canCorrect ? "Edit stock item" : "Stock item"} onClose={() => setSheet(null)}>
          <ErrorBanner message={error} />
          <fieldset disabled={sheet !== "add" && !canCorrect} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <Field label="Item name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Paracetamol 500mg" /></Field>
          <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={["Pharmacy", "Consumable", "Lab Reagent", "Equipment"]} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Field label={sheet === "add" ? "Quantity" : "In stock now"} style={{ flex: 1 }}><Input type="number" min="0" value={form.quantity} readOnly={sheet !== "add"} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="0" style={sheet === "add" ? undefined : { background: SUBTLE }} /></Field>
            <Field label="Unit" style={{ flex: 1 }}><Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} options={UNITS} /></Field>
          </div>
          <Field label="Reorder level (alert when at/below this)"><Input type="number" value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} placeholder="e.g. 10" /></Field>
          <Field label="Expiry date (optional)"><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Field label="Cost price (₦)" style={{ flex: 1 }}><Input type="number" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} placeholder="0" /></Field>
            <Field label="Selling price (₦)" style={{ flex: 1 }}><Input type="number" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} placeholder="0" /></Field>
          </div>
          <div style={{ marginBottom: 12, padding: "8px 12px", background: "#ebf4f4", borderRadius: 12, border: `1px solid ${LINE}` }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: TEAL_TEXT, letterSpacing: 0.4 }}>ONLINE PHARMACY</div>
            <div style={{ fontSize: 11.5, color: FAINT, marginBottom: 2 }}>Controls the Clinigram Telemedicine app</div>
            <ToggleRow label="Sell online" sub="Show this item in the telemedicine pharmacy" on={!!form.sellableOnline} onChange={(v) => setForm({ ...form, sellableOnline: v })} />
            {form.sellableOnline && (
              <ToggleRow label="Needs prescription" sub="Require a prescription to order online" on={!!form.requiresPrescription} onChange={(v) => setForm({ ...form, requiresPrescription: v })} />
            )}
          </div>
          </fieldset>
          {(sheet === "add" || canCorrect) && <PrimaryButton onClick={save} disabled={busy}><Save size={16} /> {busy ? "Saving..." : "Save item"}</PrimaryButton>}
          {sheet !== "add" && canCorrect && (
            <div style={{ marginTop: 12, padding: "10px 12px", border: `1px solid ${LINE}`, borderRadius: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>Adjust count (damaged, expired, miscounted)</div>
              <div style={{ display: "flex", gap: 8 }}>
                <Input type="number" aria-label="Number to add or take away" value={adjust.delta} onChange={(e) => setAdjust({ ...adjust, delta: e.target.value })} placeholder="e.g. -5" style={{ width: 90 }} />
                <Input aria-label="Reason" value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} placeholder="Reason" />
              </div>
              <GhostButton color={TEAL} onClick={doAdjust}>Apply adjustment</GhostButton>
            </div>
          )}
          {sheet !== "add" && canAdd && <GhostButton color={TEAL} onClick={() => { setRestockFor(inventory.find((i) => i.id === sheet)); setSheet(null); }}><PackagePlus size={14} /> Restock this item</GhostButton>}
          {sheet !== "add" && can(currentUser, "stock.delete") && <GhostButton onClick={() => removeItem(sheet)} color={RED}><Trash2 size={14} /> Remove item</GhostButton>}
        </Sheet>
      )}

      {showRestockHistory && <RestockHistorySheet col={restocksCol} restocks={restocksCol.data} onClose={() => setShowRestockHistory(false)} />}
      {restockFor && <RestockSheet item={restockFor} restocksCol={restocksCol} onClose={() => { setRestockFor(null); inventoryCol.refresh(); }} />}
    </div>
  );
}
