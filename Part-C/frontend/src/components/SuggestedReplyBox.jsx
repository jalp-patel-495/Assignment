import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, RefreshCw, Save, ShieldCheck, Sparkles } from "lucide-react";
import { api } from "../api";
import { OrderStatusBadge } from "./StatusBadge";

export function SuggestedReplyBox({
  initialSuggestion,
  ticketId = null,
  orderId = null,
  initialNote = "",
  title = "Suggested Reply",
  onTicketUpdated = null,
}) {
  const [replyText, setReplyText] = useState(initialSuggestion?.reply_text || "");
  const [agentNote, setAgentNote] = useState(initialNote || "");
  const [variant, setVariant] = useState(initialSuggestion?.variant ?? 0);
  const [orderStatus, setOrderStatus] = useState(initialSuggestion?.order_status || null);
  const [resolvedOrderId, setResolvedOrderId] = useState(initialSuggestion?.order_id || orderId);
  const [copied, setCopied] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [regenerating, setRegenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setReplyText(initialSuggestion?.reply_text || "");
    setAgentNote(initialNote || "");
    setVariant(initialSuggestion?.variant ?? 0);
    setOrderStatus(initialSuggestion?.order_status || null);
    setResolvedOrderId(initialSuggestion?.order_id || orderId);
    setCopied(false);
    setSavedMsg("");
    setError(null);
  }, [initialSuggestion, initialNote, ticketId, orderId]);

  const copyToClipboard = async (text) => {
    if (!text.trim()) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
  };

  const handleCopy = async () => {
    if (!replyText.trim()) return;
    try {
      await copyToClipboard(replyText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Please select text and press Ctrl+C.");
    }
  };

  const handleRegenerate = async () => {
    const nextVariant = variant + 1;
    setRegenerating(true);
    setError(null);
    setSavedMsg("");
    try {
      const res = ticketId
        ? await api.suggestTicketReply(ticketId, nextVariant, orderId)
        : await api.suggestOrderReply(orderId, nextVariant);
      setReplyText(res.reply_text);
      setVariant(res.variant);
      setOrderStatus(res.order_status);
      setResolvedOrderId(res.order_id);
      setCopied(false);
    } catch (err) {
      setError(err.message || "Failed to regenerate suggested reply.");
    } finally {
      setRegenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!ticketId) return;
    setSaving(true);
    setError(null);
    setSavedMsg("");
    try {
      const updated = await api.updateTicket(ticketId, {
        saved_reply: replyText,
        agent_note: agentNote,
      });
      setSavedMsg("Draft & note saved");
      setTimeout(() => setSavedMsg(""), 2500);
      if (onTicketUpdated) onTicketUpdated(updated);
    } catch (err) {
      setError(err.message || "Failed to save draft.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyAndResolve = async () => {
    if (!ticketId) return;
    setSaving(true);
    setError(null);
    try {
      if (replyText.trim()) {
        await copyToClipboard(replyText).catch(() => {});
        setCopied(true);
      }
      const updated = await api.updateTicket(ticketId, {
        status: "closed",
        saved_reply: replyText,
        agent_note: agentNote,
      });
      if (onTicketUpdated) onTicketUpdated(updated);
    } catch (err) {
      setError(err.message || "Failed to resolve ticket.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="reply-box">
      <div className="reply-box-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Sparkles size={15} color="#2563EB" />
          <strong style={{ fontSize: 13.5 }}>{title}</strong>
          {resolvedOrderId && (
            <span className="badge badge-neutral mono">{resolvedOrderId}</span>
          )}
          {orderStatus && <OrderStatusBadge status={orderStatus} />}
          {initialSuggestion?.is_saved_draft && (
            <span className="badge badge-shipped">Saved Draft</span>
          )}
        </div>
        <span className="reply-safety-note">
          <ShieldCheck size={14} color="#16A34A" />
          Review required — never auto-sent
        </span>
      </div>

      <textarea
        className="textarea"
        aria-label={`Suggested reply for ${ticketId || orderId || "ticket"}`}
        value={replyText}
        onChange={(e) => {
          setReplyText(e.target.value);
          setCopied(false);
          setSavedMsg("");
        }}
        rows={3}
      />

      {ticketId && (
        <input
          className="input"
          style={{ height: 34, fontSize: 12.5 }}
          value={agentNote}
          onChange={(e) => {
            setAgentNote(e.target.value);
            setSavedMsg("");
          }}
          placeholder="Optional internal agent note (e.g., Escalated to Delhivery ops)..."
          aria-label={`Internal note for ${ticketId}`}
        />
      )}

      {error && <div style={{ color: "#DC2626", fontSize: 12.5 }}>{error}</div>}

      <div className="reply-actions">
        <span style={{ fontSize: 12, color: savedMsg ? "#16A34A" : "#64748B", fontWeight: savedMsg ? 600 : 400 }}>
          {savedMsg || `Editable draft • Template #${variant + 1}`}
        </span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleRegenerate}
            disabled={regenerating || (!ticketId && !orderId)}
          >
            <RefreshCw size={13} className={regenerating ? "spin" : ""} />
            {regenerating ? "Regenerating..." : "Regenerate Reply"}
          </button>

          {ticketId && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSaveDraft}
              disabled={saving}
            >
              <Save size={13} />
              Save Draft
            </button>
          )}

          <button
            type="button"
            className={`btn btn-sm ${copied ? "btn-success" : "btn-primary"}`}
            onClick={handleCopy}
            disabled={!replyText.trim()}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? "Copied!" : "Copy Reply"}
          </button>

          {ticketId && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={handleCopyAndResolve}
              disabled={saving}
              title="Copies reply to clipboard and marks ticket closed (does not auto-send)"
            >
              <CheckCircle2 size={13} />
              Copy &amp; Resolve
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
