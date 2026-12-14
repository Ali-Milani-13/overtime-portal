import { Role,roleHome } from "@/libs/enums/role.enum";
export interface SidebarItem { label:string;path:string;icon:string }
export interface SidebarGroup { label:string;items:SidebarItem[] }
const icon="M4 5h16v14H4zM8 9h8M8 13h8";
const item=(label:string,path:string):SidebarItem=>({label,path,icon});
const personnel={label:"Personnel",items:[item("Staff list","/hr/employees"),item("Overtime bands","/hr/overtime-levels"),item("Band overview","/hr/overtime-overview"),item("Overtime deadline","/hr/overtime-notices")]};
const archive={label:"Overtime",items:[item("Approved archive","/archive")]};
const stats={label:"General report",items:[item("Workforce statistics","/personnel-statistics")]};
export const sidebarConfig:Record<Role,SidebarGroup[]>={
 [Role.HR]:[personnel,archive,stats],
 [Role.MANAGER]:[{label:"My unit",items:[item("Enter and approve overtime","/manager/overtime"),item("HR notices","/manager/notices")]},archive],
 [Role.FINANCE]:[archive],
 [Role.ADMIN]:[{label:"All sections",items:[item("Signatures","/admin/signatures"),item("Record unit overtime","/manager/overtime"),item("HR approval","/hr/overtime/imports"),item("Finance approval","/finance/overtime"),item("HR dashboard","/hr/dashboard"),item("Finance dashboard","/finance/dashboard"),item("Statistics dashboard","/statistics/dashboard"),item("My portal","/employee")]},{label:"Reference data and access",items:[item("Organisation and posts","/admin/organization"),item("Assign user roles","/admin/roles"),item("System settings","/admin/settings")]},personnel,archive,stats,{label:"Oversight",items:[item("Sign-in and activity","/admin/logs"),item("Restore deleted items","/admin/trash")]}],
 [Role.STATISTICS]:[stats],
 [Role.EMPLOYEE]:[{label:"Personnel",items:[item("My file","/employee")]}]
};
for(const role of Object.values(Role)) {
 sidebarConfig[role].unshift({label:"Workspace",items:[item("My role overview",roleHome[role])]});
 if(role!==Role.STATISTICS && role!==Role.EMPLOYEE)sidebarConfig[role].push({label:"Messages",items:[item("Support and messages","/notifications")]});
}

