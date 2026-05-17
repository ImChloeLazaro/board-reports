import { Button } from "@/components/ui/button"
import { FcGoogle } from "react-icons/fc";

import { signIn } from "@/lib/auth"

const GoogleSignIn = () => {
    return (
        <form
            action={async () => {
                "use server";
                await signIn("google", { redirectTo: "/" })
            }}
        >
            <Button variant="outline" size="sm" className="w-full">
                <FcGoogle /> Sign in with Google
            </Button>
        </form>
    )
}

export default GoogleSignIn
