"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { roleHome } from "@/libs/enums/role.enum";
export default function RedirectDashboard(){const {role}=useAuth();const router=useRouter();useEffect(()=>{if(role)router.replace(roleHome[role]);},[role,router]);return null;}
