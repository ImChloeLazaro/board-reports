import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import GoogleSignIn from "@/components/ui/google-sign-in";
import MicrosoftSignin from "@/components/ui/entra-sign-in";
const SignIn = () => {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle>Login to your account</CardTitle>
            <CardDescription>
              Choose one of the following providers to sign in to your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <GoogleSignIn />
            <MicrosoftSignin />
          </CardContent>
        </Card>
      </div>
    </div>

  )
}

export default SignIn