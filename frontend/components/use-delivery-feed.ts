"use client";
import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../lib/api-client";
import type { DeliveryRecord, DeliverySummary } from "../lib/delivery-types";
export function useDeliveryFeed(
  announcementId = "",
  includeRecords = true,
  mode = "",
) {
  const [records, setRecords] = useState<DeliveryRecord[]>([]),
    [summary, setSummary] = useState<DeliverySummary | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  useEffect(() => {
    setRecords([]);
    setSummary(null);
    setError("");
  }, [announcementId, mode]);
  useEffect(() => {
    let active = true,
      inFlight = false;
    const controller = new AbortController();
    setLoading(true);
    async function poll() {
      if (inFlight) return;
      inFlight = true;
      try {
        const query = announcementId
          ? `?announcementId=${encodeURIComponent(announcementId)}`
          : "";
        const signal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(10000),
        ]);
        const [latest, counts] = await Promise.all([
          includeRecords
            ? apiRequest<DeliveryRecord[]>(`/deliveries${query}`, { signal })
            : Promise.resolve([]),
          apiRequest<DeliverySummary>(
            `/delivery-summary${query}${mode ? `${query ? "&" : "?"}mode=${mode}` : ""}`,
            { signal },
          ),
        ]);
        if (active) {
          setRecords(mode ? latest.filter((row) => row.mode === mode) : latest);
          setSummary(counts);
          setError("");
        }
      } catch (failure) {
        if (active)
          setError(
            failure instanceof Error
              ? failure.message
              : "Delivery progress is unavailable.",
          );
      } finally {
        inFlight = false;
        if (active) setLoading(false);
      }
    }
    void poll();
    const interval = setInterval(() => void poll(), 2000);
    return () => {
      active = false;
      controller.abort();
      clearInterval(interval);
    };
  }, [announcementId, includeRecords, mode, tick]);
  const refresh = useCallback(() => setTick((value) => value + 1), []);
  const update = useCallback(
    (record: DeliveryRecord) =>
      setRecords((previous) =>
        previous.map((row) => (row.id === record.id ? record : row)),
      ),
    [],
  );
  return { records, summary, loading, error, refresh, update };
}
