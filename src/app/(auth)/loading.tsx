import { WakeUpAnimation } from "@/components/cold-start/WakeUpAnimation";

export default function AuthLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-5">
      <WakeUpAnimation variant="inline" delayMs={400} />
    </div>
  );
}
