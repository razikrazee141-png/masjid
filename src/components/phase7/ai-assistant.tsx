"use client";

import * as React from "react";
import { Bot, Send, ShieldCheck } from "lucide-react";
import { askMasjidAssistantAction } from "@/app/actions/phase7";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const PROMPTS = [
  "Generate monthly executive briefing",
  "Summarize finances and balance",
  "List pending contributions",
  "Draft a Jumu'ah announcement",
  "Show household statistics",
];

interface Msg {
  role: "user" | "assistant";
  text: string;
  scope?: string;
}

export function AiAssistant() {
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<Msg[]>([
    {
      role: "assistant",
      text: "Assalamu Alaikum! I am your Masjid Administrative Assistant. Ask for a monthly briefing, financial summary, pending contributions, household statistics, or a draft announcement.",
      scope: "Read-only · Scoped to current Masjid tenant",
    },
  ]);

  async function ask(prompt: string) {
    if (!prompt.trim()) return;
    setMessages((prev) => [...prev, { role: "user", text: prompt }]);
    setInput("");
    setLoading(true);
    const res = await askMasjidAssistantAction(prompt);
    setLoading(false);
    setMessages((prev) => [
      ...prev,
      { role: "assistant", text: res.reply, scope: res.dataScope },
    ]);
  }

  return (
    <Card className="border-gold-500/40">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bot className="h-5 w-5 text-gold-600" />
          AI Administrative Assistant
        </CardTitle>
        <CardDescription>
          Answers are generated strictly from your authenticated Masjid&apos;s permitted records. Sensitive actions always require explicit confirmation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => ask(p)}
              className="rounded-full border border-slate-300 bg-surface px-3 py-1 text-xs font-medium text-brand-900 hover:border-gold-500 hover:bg-gold-100/50 cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>

        <div className="max-h-80 overflow-y-auto space-y-3 rounded-xl border border-slate-200 bg-surface p-4">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                m.role === "user"
                  ? "ml-auto max-w-[85%] bg-brand-900 text-white"
                  : "mr-auto max-w-[92%] bg-white border border-slate-200 text-slate-800"
              }`}
            >
              {m.text}
              {m.scope && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-emerald-700 font-medium">
                  <ShieldCheck className="h-3 w-3" />
                  {m.scope}
                </p>
              )}
            </div>
          ))}
          {loading && (
            <p className="text-xs text-slate-500 italic">Analyzing authorized Masjid records...</p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about finances, households, tasks, or draft an announcement..."
          />
          <Button type="submit" variant="default" disabled={loading}>
            <Send className="h-4 w-4" />
            Ask
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
