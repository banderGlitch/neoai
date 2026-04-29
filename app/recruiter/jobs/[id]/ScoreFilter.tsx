"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

export function ScoreFilter({ initial }: { initial: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <select
      defaultValue={initial}
      className="text-sm px-2 py-1 rounded-lg border border-slate-200"
      onChange={(e) => {
        const sp = new URLSearchParams(params.toString());
        sp.set("min", e.target.value);
        router.push(`${pathname}?${sp.toString()}`);
      }}
    >
      <option value="0">All match scores</option>
      <option value="40">Match ≥ 40</option>
      <option value="60">Match ≥ 60</option>
      <option value="80">Match ≥ 80</option>
    </select>
  );
}
