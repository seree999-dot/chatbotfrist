import type { Metadata } from "next";
import { AdminConsole } from "@/components/AdminConsole";
import { APP_CONFIG } from "@/config/app.config";

export const metadata: Metadata = {
  title: `จัดการข้อมูลองค์กร | ${APP_CONFIG.appName}`,
};

export default function AdminPage() {
  return <AdminConsole />;
}
