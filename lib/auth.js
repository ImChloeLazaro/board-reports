import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { PrismaAdapter } from "@auth/prisma-adapter";
import prisma from "@/lib/db";

export const { auth, handlers, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "database",
  },
  allowDangerousEmailAccountLinking: true, // This allows linking accounts with the same email across different providers, but be cautious as it can lead to security issues if not handled properly.
  providers: [
    Google({
      allowDangerousEmailAccountLinking: true, 
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
    MicrosoftEntraID({
      allowDangerousEmailAccountLinking: true, //ensure this is added for Microsoft Entra ID as well even 2 duplicate email accounts are created for the same user, they will be linked to the same account in your database 
      clientId: process.env.AUTH_MICROSOFT_ENTRA_ID_ID,
      clientSecret: process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET,
      issuer: process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER,
    }),
  ],
  // rest of your callbacks...
})