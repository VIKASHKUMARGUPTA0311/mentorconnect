"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type SessionContact = {
  sessionId: number;
  topic: string;
  sessionDate: string;
  sessionTime: string;
  contactId: string;
  contactName: string;
  contactEmail: string;
};

type Message = {
  id: number;
  session_id: number;
  sender_id: string;
  message: string;
  created_at: string;
};

export default function MessagesPage() {
  const router = useRouter();

  const [currentUser, setCurrentUser] =
    useState<CurrentUser | null>(null);

  const [sessions, setSessions] = useState<SessionContact[]>([]);
  const [selectedSession, setSelectedSession] =
    useState<SessionContact | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState("Connecting...");

  // Load logged-in user and scheduled sessions
  useEffect(() => {
    async function loadSessions() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          router.replace("/login");
          return;
        }

        const user = authData.user;

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("id, full_name, email, role")
            .eq("id", user.id)
            .single();

        if (profileError) throw profileError;

        setCurrentUser({
          id: user.id,
          name: profile.full_name,
          email: profile.email,
          role: profile.role,
        });

        const { data: sessionData, error: sessionError } =
          await supabase
            .from("sessions")
            .select(
              "id, mentor_id, student_id, topic, session_date, session_time"
            )
            .or(
              `mentor_id.eq.${user.id},student_id.eq.${user.id}`
            )
            .eq("status", "scheduled")
            .order("session_date", { ascending: true });

        if (sessionError) throw sessionError;

        if (!sessionData || sessionData.length === 0) {
          setSessions([]);
          return;
        }

        const contactIds = [
          ...new Set(
            sessionData.map((session) =>
              session.mentor_id === user.id
                ? session.student_id
                : session.mentor_id
            )
          ),
        ];

        const { data: profiles, error: contactsError } =
          await supabase
            .from("profiles")
            .select("id, full_name, email")
            .in("id", contactIds);

        if (contactsError) throw contactsError;

        const sessionContacts: SessionContact[] =
          sessionData
            .map((session) => {
              const contactId =
                session.mentor_id === user.id
                  ? session.student_id
                  : session.mentor_id;

              const contact = profiles?.find(
                (profile) => profile.id === contactId
              );

              if (!contact) return null;

              return {
                sessionId: session.id,
                topic: session.topic,
                sessionDate: session.session_date,
                sessionTime: session.session_time,
                contactId: contact.id,
                contactName: contact.full_name,
                contactEmail: contact.email,
              };
            })
            .filter(
              (item): item is SessionContact => item !== null
            );

        setSessions(sessionContacts);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load sessions."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSessions();
  }, [router]);

  // Load messages when a session is selected
  async function loadMessages(session: SessionContact) {
    setSelectedSession(session);
    setMessages([]);
    setError("");

    const { data, error: messageError } = await supabase
      .from("messages")
      .select("id, session_id, sender_id, message, created_at")
      .eq("session_id", session.sessionId)
      .order("created_at", { ascending: true });

    if (messageError) {
      setError(messageError.message);
      return;
    }

    setMessages(data || []);
  }

  // Supabase Realtime subscription
  useEffect(() => {
    if (!selectedSession) return;

    setRealtimeStatus("Connecting...");

    const channel = supabase
      .channel(`messages-session-${selectedSession.sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `session_id=eq.${selectedSession.sessionId}`,
        },
        (payload) => {
          const newRecord = payload.new as Message;

          setMessages((previous) => {
            const alreadyExists = previous.some(
              (message) => message.id === newRecord.id
            );

            if (alreadyExists) return previous;

            return [...previous, newRecord];
          });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("Live");
        } else if (status === "CHANNEL_ERROR") {
          setRealtimeStatus("Connection error");
        } else if (status === "CLOSED") {
          setRealtimeStatus("Disconnected");
        } else {
          setRealtimeStatus("Connecting...");
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedSession?.sessionId]);

  // Send message
  async function handleSendMessage(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (
      !currentUser ||
      !selectedSession ||
      !newMessage.trim()
    ) {
      return;
    }

    setSending(true);
    setError("");

    try {
      const { data, error: sendError } = await supabase
        .from("messages")
        .insert({
          session_id: selectedSession.sessionId,
          sender_id: currentUser.id,
          message: newMessage.trim(),
        })
        .select()
        .single();

      if (sendError) throw sendError;

      setMessages((previous) => {
        const alreadyExists = previous.some(
          (message) => message.id === data.id
        );

        if (alreadyExists) return previous;

        return [...previous, data];
      });

      setNewMessage("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-5xl mx-auto">

        <button
          onClick={() =>
            router.push(
              currentUser?.role === "mentor"
                ? "/mentor-dashboard"
                : "/dashboard"
            )
          }
          className="mb-6 bg-slate-700 px-4 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back
        </button>

        <h1 className="text-3xl font-bold text-blue-400">
          Messages
        </h1>

        <p className="text-slate-400 mt-2 mb-8">
          Chat with your mentor or student through scheduled sessions.
        </p>

        {error && (
          <p className="mb-5 bg-red-900/40 border border-red-500 text-red-300 p-3 rounded-lg break-words">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-slate-400">Loading sessions...</p>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">

            <div className="bg-slate-900 p-5 rounded-xl border border-slate-700">
              <h2 className="text-xl font-bold mb-4">
                Scheduled Sessions
              </h2>

              {sessions.length === 0 ? (
                <p className="text-slate-400">
                  No scheduled sessions available for messaging.
                </p>
              ) : (
                <div className="space-y-3">
                  {sessions.map((session) => (
                    <button
                      key={session.sessionId}
                      onClick={() => loadMessages(session)}
                      className={`w-full text-left p-3 rounded-lg ${
                        selectedSession?.sessionId === session.sessionId
                          ? "bg-blue-600"
                          : "bg-slate-800 hover:bg-slate-700"
                      }`}
                    >
                      <p className="font-semibold">
                        {session.contactName}
                      </p>

                      <p className="text-sm text-blue-200 mt-1">
                        {session.topic}
                      </p>

                      <p className="text-xs text-slate-300 mt-2">
                        {session.sessionDate} | {session.sessionTime}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-2 bg-slate-900 rounded-xl border border-slate-700 flex flex-col min-h-[500px]">

              {selectedSession ? (
                <>
                  <div className="p-5 border-b border-slate-700">
                    <div className="flex justify-between items-center gap-3 flex-wrap">
                      <h2 className="text-xl font-bold">
                        {selectedSession.contactName}
                      </h2>

                      <span className="text-sm text-green-400">
                        ● {realtimeStatus}
                      </span>
                    </div>

                    <p className="text-sm text-slate-400">
                      {selectedSession.contactEmail}
                    </p>

                    <p className="text-sm text-blue-300 mt-2">
                      Session: {selectedSession.topic}
                    </p>
                  </div>

                  <div className="flex-1 p-5 space-y-4 overflow-y-auto">
                    {messages.length === 0 ? (
                      <p className="text-center text-slate-400 mt-10">
                        No messages yet. Start a conversation!
                      </p>
                    ) : (
                      messages.map((message) => (
                        <div
                          key={message.id}
                          className={`max-w-[80%] p-3 rounded-xl ${
                            message.sender_id === currentUser?.id
                              ? "ml-auto bg-blue-600"
                              : "mr-auto bg-slate-700"
                          }`}
                        >
                          <p className="break-words">
                            {message.message}
                          </p>

                          <p className="text-xs text-slate-200 mt-2">
                            {new Date(
                              message.created_at
                            ).toLocaleString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <form
                    onSubmit={handleSendMessage}
                    className="p-4 border-t border-slate-700 flex gap-3"
                  >
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) =>
                        setNewMessage(e.target.value)
                      }
                      placeholder="Type your message..."
                      maxLength={1000}
                      required
                      className="flex-1 min-w-0 p-3 rounded-lg bg-slate-800 border border-slate-600 outline-none"
                    />

                    <button
                      type="submit"
                      disabled={sending || !newMessage.trim()}
                      className="bg-blue-600 px-5 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {sending ? "Sending..." : "Send"}
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-6 text-center">
                  <p className="text-slate-400">
                    Select a scheduled session to start messaging.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}