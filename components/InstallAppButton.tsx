"use client";
import { useEffect, useState } from "react";

export default function InstallAppButton() {
  const [prompt, setPrompt] = useState<any>(null);
  useEffect(() => {
    const save = (e: Event) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", save);
    return () => window.removeEventListener("beforeinstallprompt", save);
  }, []);

  const install = async () => {
    if (!prompt) return alert("Open your browser menu and choose 'Install app' or 'Add to Home screen'. On iPhone: Safari → Share → Add to Home Screen.");
    await prompt.prompt();
    setPrompt(null);
  };

  return (
    <button type="button" onClick={install} className="text-xs font-bold bg-[#D94E1F] text-white rounded-full px-3 py-2">
      Install App
    </button>
  );
}