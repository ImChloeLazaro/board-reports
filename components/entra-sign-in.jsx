import { Button } from "@/components/ui/button"
import { FaMicrosoft } from "react-icons/fa";

import { signIn } from "@/lib/auth"
const MicrosoftSignin = () => {
    return (
        <form
            action={async () => {
                "use server";
                await signIn("microsoft-entra-id", { redirectTo: "/" })
            }}
        >
             <Button variant="outline" size="sm" className="w-full">
                <FaMicrosoft /> Sign in with Microsoft Entra ID
            </Button>
        </form>
    )
}

export default MicrosoftSignin
