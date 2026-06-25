import Link from "next/link";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="w-full max-w-sm space-y-4 rounded-xl border p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Sign Up</h1>
        <p className="text-sm text-gray-500">
          Sign-up is not yet available.{" "}
          <Link href="/sign-in" className="text-blue-600 underline">
            Sign in instead
          </Link>
        </p>
      </div>
    </div>
  );
}
