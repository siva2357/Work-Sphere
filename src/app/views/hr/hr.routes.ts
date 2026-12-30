import { Routes } from '@angular/router';

import { HrDashboard } from './hr-dashboard/hr-dashboard';
import { EmployeeDirectory } from './employee-directory/employee-directory';
import { PayrollManagement } from './payroll-management/payroll-management';
import { Announcements } from './announcements/announcements';
import { RequestManagement } from '../shared/request-management/request-management';
import { MyProfile } from '../shared/my-profile/my-profile';
import { RolesOrganizationsDepartments } from './roles-organizations-departments/roles-organizations-departments';
import { DocumentGenerator } from './document-generator/document-generator';

export const HR_ROUTES: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: HrDashboard },
  { path: 'employee-directory', component: EmployeeDirectory },
  { path: 'payroll-management', component: PayrollManagement },
  { path: 'document-generator', component: DocumentGenerator },
  { path: 'announcements', component: Announcements },
  { path: 'requests-management', component: RequestManagement },
  { path: 'organizations&departments', component: RolesOrganizationsDepartments },
  { path: 'my-profile', component: MyProfile },
];
