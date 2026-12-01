"use client";

interface FlashSpec {
  id: number;
  left: string;
  top: string;
  size: string;
  delay: string;
  duration: string;
  warm?: boolean;
}

// 42 realistic championship-arena crowd camera flashes across upper/mid/side stands
const FLASHES: FlashSpec[] = [
  { id: 1, left: "4%", top: "10%", size: "1.5rem", delay: "0.2s", duration: "3.4s" },
  { id: 2, left: "9%", top: "24%", size: "1.125rem", delay: "1.7s", duration: "4.1s", warm: true },
  { id: 3, left: "6%", top: "42%", size: "1.25rem", delay: "2.9s", duration: "3.8s" },
  { id: 4, left: "13%", top: "14%", size: "1rem", delay: "0.8s", duration: "2.9s" },
  { id: 5, left: "15%", top: "36%", size: "1.375rem", delay: "3.4s", duration: "4.6s" },
  { id: 6, left: "11%", top: "58%", size: "1rem", delay: "1.1s", duration: "3.7s", warm: true },
  { id: 7, left: "18%", top: "20%", size: "0.875rem", delay: "2.3s", duration: "3.2s" },
  { id: 8, left: "21%", top: "11%", size: "1.5rem", delay: "4.0s", duration: "4.9s" },
  { id: 9, left: "26%", top: "18%", size: "1rem", delay: "0.5s", duration: "3.5s" },
  { id: 10, left: "31%", top: "12%", size: "1.25rem", delay: "2.6s", duration: "4.2s", warm: true },
  { id: 11, left: "35%", top: "25%", size: "0.875rem", delay: "1.4s", duration: "3.1s" },
  { id: 12, left: "39%", top: "15%", size: "1.375rem", delay: "3.1s", duration: "4.4s" },
  { id: 13, left: "43%", top: "10%", size: "1.125rem", delay: "0.6s", duration: "3.6s" },
  { id: 14, left: "47%", top: "21%", size: "1rem", delay: "2.0s", duration: "3.3s", warm: true },
  { id: 15, left: "52%", top: "13%", size: "1.5rem", delay: "3.8s", duration: "4.7s" },
  { id: 16, left: "56%", top: "24%", size: "0.875rem", delay: "1.2s", duration: "2.8s" },
  { id: 17, left: "61%", top: "11%", size: "1.25rem", delay: "2.7s", duration: "4.0s" },
  { id: 18, left: "66%", top: "19%", size: "1.375rem", delay: "0.3s", duration: "3.5s", warm: true },
  { id: 19, left: "71%", top: "14%", size: "1rem", delay: "3.3s", duration: "4.3s" },
  { id: 20, left: "75%", top: "22%", size: "1.5rem", delay: "1.5s", duration: "3.9s" },
  { id: 21, left: "80%", top: "12%", size: "1.125rem", delay: "2.4s", duration: "3.6s" },
  { id: 22, left: "84%", top: "28%", size: "1.375rem", delay: "0.9s", duration: "4.5s", warm: true },
  { id: 23, left: "88%", top: "16%", size: "1.25rem", delay: "3.6s", duration: "4.1s" },
  { id: 24, left: "93%", top: "22%", size: "1.5rem", delay: "1.8s", duration: "3.4s" },
  { id: 25, left: "95%", top: "38%", size: "1rem", delay: "0.4s", duration: "3.1s" },
  { id: 26, left: "90%", top: "52%", size: "1.25rem", delay: "2.2s", duration: "4.2s" },
  { id: 27, left: "86%", top: "64%", size: "1rem", delay: "3.9s", duration: "4.8s", warm: true },
  { id: 28, left: "94%", top: "68%", size: "0.875rem", delay: "1.0s", duration: "3.0s" },
  { id: 29, left: "5%", top: "66%", size: "1.125rem", delay: "2.8s", duration: "3.9s" },
  { id: 30, left: "14%", top: "72%", size: "0.875rem", delay: "0.7s", duration: "3.3s" },
  { id: 31, left: "48%", top: "48%", size: "1.125rem", delay: "1.9s", duration: "4.4s" },
  { id: 32, left: "54%", top: "56%", size: "1rem", delay: "3.0s", duration: "3.7s", warm: true },
  { id: 33, left: "44%", top: "62%", size: "0.875rem", delay: "0.1s", duration: "3.2s" },
  { id: 34, left: "22%", top: "32%", size: "1rem", delay: "2.5s", duration: "3.8s" },
  { id: 35, left: "78%", top: "34%", size: "1.125rem", delay: "1.3s", duration: "4.0s" },
  { id: 36, left: "3%", top: "28%", size: "1.25rem", delay: "3.5s", duration: "4.5s" },
  { id: 37, left: "97%", top: "14%", size: "1.125rem", delay: "2.1s", duration: "3.6s" },
  { id: 38, left: "63%", top: "36%", size: "0.875rem", delay: "4.2s", duration: "4.9s", warm: true },
  { id: 39, left: "37%", top: "38%", size: "1rem", delay: "1.6s", duration: "3.5s" },
  { id: 40, left: "50%", top: "8%", size: "1.375rem", delay: "2.9s", duration: "4.1s" },
  { id: 41, left: "82%", top: "46%", size: "1.125rem", delay: "0.5s", duration: "3.4s" },
  { id: 42, left: "17%", top: "49%", size: "1.25rem", delay: "3.2s", duration: "4.3s" },
];

export function ArenaFlashes() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ zIndex: "var(--z-base)" }}
    >
      {FLASHES.map((f) => (
        <span
          key={f.id}
          className={f.warm ? "arena-flash arena-flash-warm" : "arena-flash"}
          style={{
            left: f.left,
            top: f.top,
            width: f.size,
            height: f.size,
            animationDelay: f.delay,
            animationDuration: f.duration,
          }}
        />
      ))}
    </div>
  );
}
