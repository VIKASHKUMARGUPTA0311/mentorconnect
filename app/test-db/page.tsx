"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function TestDatabase() {
  const [status, setStatus] = useState("Checking connection...");

  useEffect(() => {
    async function testConnection() {
      try {
        const { error } = await supabase
          .from("profiles")
          .select("*")
          .limit(1);

        if (error) {
          setStatus("Connected, but profiles table is not ready: " + error.message);
          return;
        }

        setStatus("Supabase connected successfully!");
      } catch {
        setStatus("Connection failed. Check your Supabase settings.");
      }
    }

    testConnection();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <div className="bg-slate-900 p-8 rounded-xl text-center">
        <h1 className="text-2xl font-bold mb-4">
          MentorConnect Database Test
        </h1>

        <p>{status}</p>
      </div>
    </main>
  );
}