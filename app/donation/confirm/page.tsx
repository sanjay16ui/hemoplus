import { confirmDonationToken } from "@/lib/donationActions";

export default async function DonationConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  const result = token
    ? await confirmDonationToken(token)
    : { ok: false, message: "Missing donation token." };

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
      <div
        className={`w-full rounded-xl border p-6 ${
          result.ok
            ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30"
            : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
        }`}
      >
        <h1
          className={`text-lg font-semibold ${
            result.ok
              ? "text-green-800 dark:text-green-300"
              : "text-red-800 dark:text-red-300"
          }`}
        >
          {result.ok ? "Donation confirmed" : "Could not confirm donation"}
        </h1>
        <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">
          {result.message}
        </p>
        {result.ok && (
          <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
            {result.bankName}: {result.bloodType} stock is now{" "}
            {result.newTotal} unit(s).
          </p>
        )}
      </div>
    </div>
  );
}
