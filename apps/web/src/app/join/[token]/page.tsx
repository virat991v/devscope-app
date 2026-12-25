import AuthForm from "@/components/AuthForm";

/** Invite join: token is preserved through login/signup (PROJECT-BRIEF). */
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="flex flex-col items-center px-6 py-16 gap-6">
      <p className="eyebrow">{"// Class invitation"}</p>
      <p className="text-muted max-w-md text-center">
        You were invited to join a class on DEVSCOPE. Create your student
        account (or log in) and you will be added automatically.
      </p>
      <AuthForm inviteToken={token} />
    </div>
  );
}
