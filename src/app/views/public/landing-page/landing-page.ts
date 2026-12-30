import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Button } from '../../../library/UI/components/button/button';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, Button],
  templateUrl: './landing-page.html',
  styleUrl: './landing-page.css',
})
export class LandingPage {
  highlights = [
    { value: '99.9%', label: 'Platform Uptime', icon: 'bi-activity' },
    { value: '10+', label: 'Integrated Modules', icon: 'bi-grid-1x2-fill' },
    { value: '2-Tier', label: 'Role Portals (HR & Staff)', icon: 'bi-shield-lock-fill' },
    { value: 'AI + PDF', label: 'Biometrics & Doc Engine', icon: 'bi-cpu-fill' },
  ];

  corePillars = [
    {
      icon: 'bi-diagram-3-fill',
      badge: 'Organization & RBAC',
      title: 'Smart Hierarchy & Role Routing',
      description:
        'Automatically maps employees across organizational levels (L1–L10 & H1–H6), departments, and designations with granular role-based access control.',
      points: ['Multi-department structure', 'Level & designation mapping', 'Dynamic sidebar & permissions'],
    },
    {
      icon: 'bi-people-fill',
      badge: 'People & Onboarding',
      title: 'Enterprise Employee Directory',
      description:
        'Centralize employee profiles, reporting structures, and department rosters with instant search, workspace status filters, and bulk CSV onboarding.',
      points: ['Searchable personnel directory', 'Bulk CSV employee import', 'Reporting lines & team rosters'],
    },
    {
      icon: 'bi-calendar2-check-fill',
      badge: 'Time & Biometrics',
      title: 'Biometric Attendance & Leaves',
      description:
        'Local AI face-recognition check-in with liveness verification and office/remote geofencing, paired with leave quotas and instant manager approvals.',
      points: ['Face-ID & geofence punch-in', 'Custom leave quotas & balances', 'One-click approval workflows'],
    },
    {
      icon: 'bi-kanban-fill',
      badge: 'Execution & Delivery',
      title: 'Projects, Tasks & Team Synergy',
      description:
        'Bridge HR data with daily execution. Create projects, assign tasks with priorities, and monitor sprint progress across cross-functional teams.',
      points: ['Project & team workspaces', 'Task status & priority tracking', 'Direct team member profiles'],
    },
    {
      icon: 'bi-cash-coin',
      badge: 'Compensation & Docs',
      title: 'Payroll & Official Document Engine',
      description:
        'Generate itemized monthly payslips, manage tax & allowance breakdowns, and issue verified HR letters and documents in seconds.',
      points: ['Automated salary computation', 'Downloadable PDF payslips', 'Official offer & experience letters'],
    },
    {
      icon: 'bi-inbox-fill',
      badge: 'Employee Service Desk',
      title: 'Unified Request & Announcement Hub',
      description:
        'Centralize IT, asset, and HR support requests while keeping everyone aligned through targeted company announcements.',
      points: ['SLA-backed request tracking', 'Company-wide broadcasts', 'Real-time notification feed'],
    },
  ];

  platformLifecycle = [
    {
      phase: 'Stage 1 · Structure',
      title: 'Org Hierarchy & Directory',
      detail: 'Configure departments, levels (L1–L10 & H1–H6), and onboard staff individually or via bulk CSV.',
      icon: 'bi-diagram-3-fill',
    },
    {
      phase: 'Stage 2 · Presence',
      title: 'Biometric Attendance & Leaves',
      detail: 'Employees check in via local face recognition & geofencing while managing hybrid schedules and leave requests.',
      icon: 'bi-person-bounding-box',
    },
    {
      phase: 'Stage 3 · Execution',
      title: 'Projects, Tasks & Service Desk',
      detail: 'Managers form project squads, assign prioritized tasks, and resolve internal IT and HR service tickets.',
      icon: 'bi-kanban-fill',
    },
    {
      phase: 'Stage 4 · Rewards & Docs',
      title: 'Payroll & PDF Document Studio',
      detail: 'Run monthly payroll and issue verified payslips, offer, appraisal, and experience letters directly to staff vaults.',
      icon: 'bi-file-earmark-pdf-fill',
    },
  ];

  workflowSteps = [
    {
      step: '01',
      title: 'Configure Organization & Roles',
      desc: 'Define departments, organizational levels, and designations to mirror your enterprise structure.',
      icon: 'bi-building-gear',
    },
    {
      step: '02',
      title: 'Onboard Workforce & Form Squads',
      desc: 'Add employees individually or via bulk CSV import, assign reporting managers, and organize project teams.',
      icon: 'bi-people-fill',
    },
    {
      step: '03',
      title: 'Automate Daily Operations',
      desc: 'Track biometric attendance, approve leaves and requests, run monthly payroll, and generate official PDFs.',
      icon: 'bi-rocket-takeoff-fill',
    },
  ];
}
