"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Notification = {
  id: number;
  user_id: string;
  actor_id: string | null;
  type: string;
  title: string;
  message: string;
  related_id: number | null;
  is_read: boolean;
  created_at: string;
};

export default function NotificationsPage() {
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);

  // Load notifications
  useEffect(() => {
    async function loadNotifications() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          router.replace("/login");
          return;
        }

        setUserId(authData.user.id);

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("role")
            .eq("id", authData.user.id)
            .single();

        if (profileError) throw profileError;

        setRole(profile.role);

        const { data, error: notificationError } =
          await supabase
            .from("notifications")
            .select("*")
            .eq("user_id", authData.user.id)
            .order("created_at", { ascending: false });

        if (notificationError) throw notificationError;

        setNotifications(data || []);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load notifications."
        );
      } finally {
        setLoading(false);
      }
    }

    loadNotifications();
  }, [router]);

  // Real-time notifications
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const newNotification =
            payload.new as Notification;

          setNotifications((previous) => {
            if (
              previous.some(
                (item) => item.id === newNotification.id
              )
            ) {
              return previous;
            }

            return [newNotification, ...previous];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  // Mark one notification as read
  async function markAsRead(id: number) {
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", userId);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setNotifications((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, is_read: true } : item
      )
    );
  }

  // Mark all notifications as read
  async function markAllAsRead() {
    setUpdating(true);
    setError("");

    const { error: updateError } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);

    if (updateError) {
      setError(updateError.message);
    } else {
      setNotifications((previous) =>
        previous.map((item) => ({ ...item, is_read: true }))
      );
    }

    setUpdating(false);
  }

  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-4xl mx-auto">

        <button
          onClick={() =>
            router.push(
              role === "mentor"
                ? "/mentor-dashboard"
                : "/dashboard"
            )
          }
          className="mb-6 bg-slate-700 px-4 py-2 rounded-lg hover:bg-slate-600"
        >
          ← Back
        </button>

        <div className="flex justify-between items-center gap-4 flex-wrap mb-8">
          <div>
            <h1 className="text-3xl font-bold text-blue-400">
              🔔 Notifications
            </h1>

            <p className="text-slate-400 mt-2">
              Stay updated with your mentorship activities.
            </p>
          </div>

          <div className="bg-blue-600 px-4 py-2 rounded-lg">
            {unreadCount} Unread
          </div>
        </div>

        {error && (
          <p className="mb-5 bg-red-900/40 border border-red-500 text-red-300 p-3 rounded-lg break-words">
            {error}
          </p>
        )}

        <div className="flex justify-between items-center mb-5">
          <h2 className="text-xl font-bold">
            All Notifications
          </h2>

          <button
            onClick={markAllAsRead}
            disabled={unreadCount === 0 || updating}
            className="text-sm text-blue-400 hover:text-blue-300 disabled:opacity-40"
          >
            {updating ? "Updating..." : "Mark all as read"}
          </button>
        </div>

        {loading ? (
          <p className="text-slate-400">
            Loading notifications...
          </p>
        ) : notifications.length === 0 ? (
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-10 text-center">
            <p className="text-4xl mb-3">🔔</p>
            <h3 className="text-xl font-bold">
              No Notifications Yet
            </h3>
            <p className="text-slate-400 mt-2">
              Your updates will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {notifications.map((item) => (
              <div
                key={item.id}
                className={`p-5 rounded-xl border ${
                  item.is_read
                    ? "bg-slate-900 border-slate-700"
                    : "bg-blue-950/50 border-blue-500"
                }`}
              >
                <div className="flex justify-between gap-3">
                  <div className="flex gap-3">
                    <span className="text-2xl">
                      {item.type === "mentor_request"
                        ? "👤"
                        : item.type === "request_accepted"
                        ? "✅"
                        : item.type === "request_rejected"
                        ? "❌"
                        : item.type === "session_scheduled"
                        ? "📅"
                        : "💬"}
                    </span>

                    <div>
                      <h3 className="font-bold">
                        {item.title}
                      </h3>

                      <p className="text-slate-300 mt-1">
                        {item.message}
                      </p>

                      <p className="text-xs text-slate-400 mt-3">
                        {new Date(
                          item.created_at
                        ).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {!item.is_read && (
                    <span className="text-xs text-blue-300 whitespace-nowrap">
                      ● New
                    </span>
                  )}
                </div>

                {!item.is_read && (
                  <button
                    onClick={() => markAsRead(item.id)}
                    className="mt-4 text-sm text-blue-400 hover:text-blue-300"
                  >
                    Mark as read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}