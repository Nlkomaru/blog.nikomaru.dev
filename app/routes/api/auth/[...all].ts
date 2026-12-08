import { defineHandler } from "void";
import { getAuth } from "../../../lib/auth";

const handle = defineHandler((c) => getAuth(c.req.raw).handler(c.req.raw));
export const GET = handle;
export const POST = handle;
