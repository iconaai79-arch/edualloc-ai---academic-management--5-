import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { User, Role, Department, UserUpdateData, Institution, Constituency, County, Branch } from '../types';
import { RETAIL_SUBTYPES } from '../constants';
import { getRolesForInstitution, formatRoleDisplayName, isSchoolInstitution, isHigherEdInstitution, isDSInstitution } from '../utils/roleUtils';
import { apiService } from '../services/apiService';
import { BanknotesIcon } from './icons/BanknotesIcon';

const ROLES_REQUIRING_DEPARTMENT: Role[] = ['admin', 'deputy', 'hod', 'lecturer', 'tto', 'head_teacher', 'dos', 'teacher', 'driving_instructor', 'operation_manager', 'operations_manager'];

interface EditUserModalProps {
  user: User;
  departments: Department[];
  onClose: () => void;
  // FIXED: Changed to async to match consumer usage
  onSave: (lecturerId: string, data: UserUpdateData) => Promise<void> | void;
  currentInstitution?: Institution | null;
  fixedDepartmentId?: string;
  isCoop?: boolean;
  isSuperAdmin?: boolean;
  branches?: Branch[];
}

export const EditUserModal: React.FC<EditUserModalProps> = ({ user, departments, onClose, onSave, currentInstitution, fixedDepartmentId, isCoop: isCoopProp, isSuperAdmin = false, branches: propsBranches }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [staffId, setStaffId] = useState('');
  const [expertise, setExpertise] = useState('');
  const [roles, setRoles] = useState<Role[]>([]);
  const [assignedDepartmentId, setAssignedDepartmentId] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [driverType, setDriverType] = useState<'staff' | 'private'>('staff');
  const [hourlyRate, setHourlyRate] = useState<string>('');
  const [weekendHourlyRate, setWeekendHourlyRate] = useState<string>('');
  const [customPermissions, setCustomPermissions] = useState<Record<string, boolean>>({});
  const [dahuaPin, setDahuaPin] = useState<string>('');
  const [dahuaEnrollmentId, setDahuaEnrollmentId] = useState<string>('');

  const [branches, setBranches] = useState<Branch[]>(propsBranches || []);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');

  const [constituencies, setConstituencies] = useState<Constituency[]>([]);
  const [counties, setCounties] = useState<County[]>([]);
  const [selectedConstituency, setSelectedConstituency] = useState('');
  const [selectedCounty, setSelectedCounty] = useState('');

  useEffect(() => {
    if (propsBranches && propsBranches.length > 0) {
      setBranches(propsBranches);
    } else if (currentInstitution?.id) {
      apiService.fetchModuleRecords<Branch>('branches', currentInstitution.id)
        .then(res => {
          const instBranches = (res || []).filter((b: any) =>
            (b.institutionId || b.institution_id) === currentInstitution.id
          );
          setBranches(instBranches);
        })
        .catch(console.error);
    }
  }, [propsBranches, currentInstitution?.id]);

  const needsDepartment = useMemo(() => {
    return roles.some(r => ROLES_REQUIRING_DEPARTMENT.includes(r)) && 
           !roles.some(r => r.startsWith('constituency_') || r.startsWith('county_'));
  }, [roles]);

  useEffect(() => {
    if (isSuperAdmin) {
      apiService.fetchModuleRecords<Constituency>('constituencies').then(setConstituencies).catch(console.error);
      apiService.fetchModuleRecords<County>('counties').then(setCounties).catch(console.error);
    }
  }, [isSuperAdmin]);

  const selectableRoles = useMemo(() => {
    const list = getRolesForInstitution(currentInstitution).filter(r => !['customer', 'lead'].includes(r));
    if (isSuperAdmin) {
      const extras: Role[] = ['super_admin', 'reseller', 'county_admin', 'county_staff', 'constituency_admin', 'constituency_staff'];
      extras.forEach(r => {
        if (!list.includes(r)) list.push(r);
      });
    }
    return list;
  }, [currentInstitution, isSuperAdmin]);

  const isRetailAgency = !['sacco', 'cooperative', 'financial / sacco'].includes((currentInstitution?.institutionType || '').toLowerCase()) && RETAIL_SUBTYPES.includes(currentInstitution?.businessSubType || '');
  const isSchool = isSchoolInstitution(currentInstitution);
  const isHigherEd = isHigherEdInstitution(currentInstitution);
  const isEdu = isSchool || isHigherEd;
  const isDS = isDSInstitution(currentInstitution);
  const isCoop = useMemo(() => {
    if (typeof isCoopProp === 'boolean') return isCoopProp;
    const type = currentInstitution?.institutionType;
    if (type === 'SACCO' || (type as string)?.toLowerCase() === 'financial / sacco') return false;
    const subType = currentInstitution?.businessSubType?.toLowerCase() || '';
    return type === 'Cooperative' || type === 'Agrovet' || subType.includes('coop') || subType.includes('dairy') || subType.includes('tea') || subType.includes('coffee') || subType.includes('sugar');
  }, [currentInstitution, isCoopProp]);

  const isPm = useMemo(() => {
    const type = currentInstitution?.institutionType;
    const subType = currentInstitution?.businessSubType?.toLowerCase() || '';
    return type === 'Property Management' || subType.includes('property management');
  }, [currentInstitution]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
      setPhoneNumber(user.phoneNumber);
      setStaffId(user.staffId || '');
      setExpertise(user.expertise?.join(', ') || '');
      const userRoles = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
      const validRoles = userRoles.filter(r => r && selectableRoles.includes(r as Role));
      setRoles(validRoles);
      // Use fixed ID if provided, otherwise fallback to user's dept or empty
      setAssignedDepartmentId(fixedDepartmentId || user.departmentId || '');
      setGender(user.gender || 'Male');
      setDriverType(user.driverType || 'staff');
      setCustomPermissions(user.customPermissions || {
        procurement: userRoles.includes('procurement_officer') || user.role === 'procurement_officer' || true,
        billing: true,
        expenses: true,
        requisitions: true,
        reports: true,
        settings: userRoles.includes('admin') || user.role === 'admin' || user.role === 'head_teacher' || false
      });

      if (userRoles.some(r => r.startsWith('constituency_'))) {
        setSelectedConstituency(user.institutionId || '');
      } else {
        setSelectedConstituency('');
      }
      if (userRoles.some(r => r.startsWith('county_'))) {
        setSelectedCounty(user.institutionId || '');
      } else {
        setSelectedCounty('');
      }

      setSelectedBranchId(user.branchId || (user as any).branch_id || '');

      const rawHourly = user.hourlyRate ?? (user as any).hourly_rate ?? user.weekdayHourlyRate ?? (user as any).weekday_hourly_rate ?? user.metadata?.hourlyRate ?? user.metadata?.weekdayHourlyRate;
      setHourlyRate(rawHourly !== undefined && rawHourly !== null && rawHourly !== '' ? String(rawHourly) : '');

      const rawWeekendHourly = user.weekendHourlyRate ?? (user as any).weekend_hourly_rate ?? user.metadata?.weekendHourlyRate;
      setWeekendHourlyRate(rawWeekendHourly !== undefined && rawWeekendHourly !== null && rawWeekendHourly !== '' ? String(rawWeekendHourly) : '');

      // Load Dahua Biometric Enrollment for this staff member
      const targetInstId = currentInstitution?.id || user.institutionId;
      if (targetInstId && user.id) {
        apiService.fetchModuleRecords<any>('biometric_enrollments', targetInstId)
          .then(enrollments => {
            const enr = (enrollments || []).find((e: any) => 
              (e.staffId === user.id || e.staff_id === user.id)
            );
            if (enr) {
              setDahuaPin(String(enr.devicePin || enr.device_pin || ''));
              setDahuaEnrollmentId(enr.id || '');
            } else {
              setDahuaPin('');
              setDahuaEnrollmentId('');
            }
          })
          .catch(console.error);
      }
    }
  }, [user, fixedDepartmentId, selectableRoles, currentInstitution?.id]);

  const toggleRole = (r: Role) => {
    setRoles(prev =>
      prev.includes(r)
        ? prev.filter(role => role !== r)
        : [...prev, r]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const expertiseArray = expertise.split(',').map(item => item.trim()).filter(Boolean);

    if (!name.trim()) {
      alert("Full Name is required.");
      return;
    }
    if (!email.trim()) {
      alert("Email Address is required.");
      return;
    }
    const finalPhone = phoneNumber.trim() || user.phoneNumber;
    if (!finalPhone) {
      alert("Phone Contact is required.");
      return;
    }

    if (roles.length === 0) {
      alert("Please select at least one role.");
      return;
    }

    if (!isSchool && !isCoop && !isPm && needsDepartment && !assignedDepartmentId && isEdu && !isDS) {
      alert("Please assign a department for one of the selected professional roles.");
      return;
    }

    if (isSuperAdmin) {
      if (roles.some(r => r.startsWith('constituency_')) && !selectedConstituency) {
        alert('Please select an Assigned Constituency.');
        return;
      }
      if (roles.some(r => r.startsWith('county_')) && !selectedCounty) {
        alert('Please select an Assigned County.');
        return;
      }
    }

    if (!staffId.trim()) {
      alert("ID / Member Number is required under Professional details.");
      return;
    }

    const isStudent = roles.includes('student') || user.role === 'student';
    if (!isStudent && (isEdu || isRetailAgency || isCoop) && !expertise.trim()) {
      alert("Skills / Experience is required under Professional details.");
      return;
    }

    const uniqueRoles = [...new Set(roles)];
    let finalInstitutionId = currentInstitution?.id || user.institutionId || '';
    let finalCountyId = user.countyId;

    if (isSuperAdmin) {
      if (roles.some(r => r.startsWith('constituency_'))) {
        finalInstitutionId = selectedConstituency;
        finalCountyId = constituencies.find(c => c.name === selectedConstituency)?.countyId;
      } else if (roles.some(r => r.startsWith('county_'))) {
        finalInstitutionId = selectedCounty;
        finalCountyId = selectedCounty;
      }
    }

    try {
      await onSave(user.id, {
        name,
        email,
        phoneNumber: finalPhone,
        staffId,
        expertise: expertiseArray,
        role: uniqueRoles[0], // Keep first as primary
        roles: uniqueRoles,
        departmentId: (needsDepartment && !isCoop && !isPm && isEdu && !isDS) ? assignedDepartmentId : undefined,
        gender,
        driverType: roles.includes('driver') ? driverType : undefined,
        institutionId: finalInstitutionId,
        countyId: finalCountyId,
        customPermissions,
        branchId: selectedBranchId ? selectedBranchId : null,
        branch_id: selectedBranchId ? selectedBranchId : null,
        hourlyRate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
        hourly_rate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
        weekdayHourlyRate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
        weekday_hourly_rate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
        weekendHourlyRate: weekendHourlyRate.trim() !== '' && !isNaN(Number(weekendHourlyRate)) ? Number(weekendHourlyRate) : undefined,
        weekend_hourly_rate: weekendHourlyRate.trim() !== '' && !isNaN(Number(weekendHourlyRate)) ? Number(weekendHourlyRate) : undefined,
        metadata: {
          ...(user.metadata || {}),
          hourlyRate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
          hourly_rate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
          weekdayHourlyRate: hourlyRate.trim() !== '' && !isNaN(Number(hourlyRate)) ? Number(hourlyRate) : undefined,
          weekendHourlyRate: weekendHourlyRate.trim() !== '' && !isNaN(Number(weekendHourlyRate)) ? Number(weekendHourlyRate) : undefined,
        }
      });

      // Persist / Update Dahua Biometric Enrollment if specified
      if (dahuaPin.trim()) {
        const cleanPin = dahuaPin.trim();
        await apiService.saveModuleRecord('biometric_enrollments', {
          ...(dahuaEnrollmentId ? { id: dahuaEnrollmentId } : {}),
          institution_id: finalInstitutionId,
          institutionId: finalInstitutionId,
          staff_id: user.id,
          staffId: user.id,
          device_pin: cleanPin,
          devicePin: cleanPin,
          fingerprint_index: 0,
          is_active: true,
        });

        // Backfill any unlinked attendance logs matching this Dahua device PIN
        try {
          const rawLogs = await apiService.fetchModuleRecords<any>('staff_attendance_logs', finalInstitutionId, true as any);
          const unlinkedForThisPin = (rawLogs || []).filter(l => 
            (String(l.device_pin || l.devicePin || l.card_no || l.cardNo || '') === cleanPin)
          );
          for (const logItem of unlinkedForThisPin) {
            if (!logItem.staff_id || logItem.staff_id !== user.id || !logItem.is_processed) {
              await apiService.saveModuleRecord('staff_attendance_logs', {
                ...logItem,
                staff_id: user.id,
                staffId: user.id,
                is_processed: true,
                isProcessed: true
              });
            }
          }
        } catch (backfillErr) {
          console.warn('[EditUserModal] Backfill error:', backfillErr);
        }
      }

      onClose();
    } catch (err: any) {
      alert("Persistence Failure: " + (err.message || "The records could not be synchronized with the cloud registry."));
    }
  };

  const [activeTab, setActiveTab] = useState<'basic' | 'pro' | 'access'>('basic');

  if (!user) return null;

  const modalContent = (
    <div className="fixed inset-0 bg-slate-900/80 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800" onClick={(e) => e.stopPropagation()}>
        <div className="p-8 pb-4 shrink-0 flex justify-between items-center bg-white dark:bg-slate-900">
          <div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">
              User Profile Registry
            </h3>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Editing: {user.name}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors text-slate-400">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Tabs Navigation */}
        <div className="px-8 shrink-0 border-b border-slate-100 dark:border-slate-800 flex gap-8">
          {(['basic', 'pro', 'access'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-4 text-[10px] font-black uppercase tracking-widest transition-all relative ${activeTab === tab ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              {tab === 'basic' ? 'Basic Info' : tab === 'pro' ? (isRetailAgency ? 'Experience' : (isCoop ? 'Experience / Stats' : 'Professional')) : 'Access Control'}
              {activeTab === tab && <div className="absolute bottom-0 left-0 right-0 h-1 bg-indigo-600 rounded-t-full shadow-[0_-2px_8_px_rgba(79,70,229,0.4)]" />}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-8 space-y-6 overflow-y-auto">
            {activeTab === 'basic' && (
              <div className="space-y-6 animate-fade-in-up">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Full Name</label>
                    <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="form-input" placeholder="e.g. John Doe" required />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Gender Identity</label>
                    <select value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')} className="form-select">
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Email Address</label>
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="form-input" placeholder="john@example.com" required />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Phone Contact</label>
                    <input type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="form-input" placeholder="0712345678" required />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'pro' && (
              <div className="space-y-6 animate-fade-in-up">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">{isRetailAgency ? 'ID Number' : (isCoop ? 'ID / Member Number' : 'Staff / Student ID')}</label>
                  <input type="text" value={staffId} onChange={(e) => setStaffId(e.target.value)} className="form-input font-mono font-bold text-indigo-600 dark:text-indigo-400" placeholder={isRetailAgency ? "e.g. 12345678" : "EMP-001"} />
                </div>

                {/* Dahua Facial Biometric Terminal Link */}
                <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider">
                      Dahua Facial Biometric ID / Device PIN
                    </label>
                    {dahuaPin ? (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-black bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        Linked: #{dahuaPin}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-slate-100 dark:bg-slate-800 text-slate-400">
                        Unlinked
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={dahuaPin}
                    onChange={(e) => setDahuaPin(e.target.value)}
                    className="form-input font-mono font-bold text-slate-900 dark:text-white"
                    placeholder="e.g. 101, 1, 2, or Dahua terminal User ID"
                  />
                  <p className="text-[9px] text-slate-400 font-medium">
                    Enter the User ID programmed on the Dahua facial recognition terminal (e.g. 101). Scans from the device with this ID will automatically link to this staff member.
                  </p>
                </div>
                {(isEdu || isRetailAgency || isCoop) && (
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">{isRetailAgency ? 'Skills / Experience' : (isCoop ? 'Farmer Stats / Expertise' : 'Expertise / Skills (comma separated)')}</label>
                    <textarea value={expertise} onChange={(e) => setExpertise(e.target.value)} rows={3} className="form-input resize-none" placeholder={isRetailAgency ? "e.g. Sales, Customer Service, Field Operations" : "e.g. Mathematics, Pedagogy, Sports Coaching"} />
                  </div>
                )}
                {roles.includes('driver') && (
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Driver Type</label>
                    <select value={driverType} onChange={(e) => setDriverType(e.target.value as 'staff' | 'private')} className="form-select">
                      <option value="staff">Official Staff</option>
                      <option value="private">Private / Outsourced</option>
                    </select>
                  </div>
                )}

                {/* Teacher Hourly Pay Rates & Tariffs (Super Admin Editable) */}
                {(isSuperAdmin || isEdu || roles.some(r => ['teacher', 'lecturer', 'head_teacher', 'dos', 'staff'].includes(r))) && (
                  <div className="p-5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
                          <BanknotesIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <label className="block text-[11px] font-black uppercase text-slate-900 dark:text-white tracking-wider">
                            Teacher Hourly Pay Rates (Tariff Overrides)
                          </label>
                          <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                            {isSuperAdmin
                              ? 'Configure custom hourly compensation rates for this educator.'
                              : 'Custom instructor rate assigned by Super Admin.'}
                          </p>
                        </div>
                      </div>
                      {isSuperAdmin ? (
                        <span className="px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-wider bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
                          ⚡ Super Admin Authorized
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500">
                          🔒 Read-Only
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">
                          Weekday Lesson Rate (KES / hr)
                        </label>
                        <div className="relative group">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[10px] font-black tracking-wider text-slate-400 group-focus-within:text-indigo-600 font-mono select-none">
                            KES
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={hourlyRate}
                            onChange={(e) => setHourlyRate(e.target.value)}
                            disabled={!isSuperAdmin}
                            className="form-input pl-12 font-mono font-bold text-slate-900 dark:text-white disabled:opacity-60 disabled:cursor-not-allowed"
                            placeholder="Default (School Tariff)"
                          />
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 ml-1 font-medium">
                          Standard weekday remedial & extra session tariff
                        </p>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">
                          Weekend Lesson Rate (KES / hr)
                        </label>
                        <div className="relative group">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[10px] font-black tracking-wider text-slate-400 group-focus-within:text-indigo-600 font-mono select-none">
                            KES
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={weekendHourlyRate}
                            onChange={(e) => setWeekendHourlyRate(e.target.value)}
                            disabled={!isSuperAdmin}
                            className="form-input pl-12 font-mono font-bold text-slate-900 dark:text-white disabled:opacity-60 disabled:cursor-not-allowed"
                            placeholder="Default (School Weekend Tariff)"
                          />
                        </div>
                        <p className="text-[9px] text-slate-400 mt-1 ml-1 font-medium">
                          Saturday & Sunday lesson tariff override
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'access' && (
              <div className="space-y-6 animate-fade-in-up">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-3 ml-1">Assigned Security Roles</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {selectableRoles.map((r) => (
                        <label key={r} className={`flex items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer ${roles.includes(r as Role) ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'border-slate-100 dark:border-slate-800'}`}>
                          <input
                            type="checkbox"
                            checked={roles.includes(r as Role)}
                            onChange={() => toggleRole(r as Role)}
                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className={`text-[10px] font-bold uppercase tracking-tight ${roles.includes(r as Role) ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500'}`}>
                            {formatRoleDisplayName(r as Role, currentInstitution)}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {isSuperAdmin && roles.some(r => r.startsWith('constituency_')) && (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Assigned Constituency</label>
                      <select value={selectedConstituency} onChange={e => setSelectedConstituency(e.target.value)} className="form-select">
                        <option value="">-- Select Constituency --</option>
                        {(constituencies || []).map(c => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {isSuperAdmin && roles.some(r => r.startsWith('county_')) && (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Assigned County</label>
                      <select value={selectedCounty} onChange={e => setSelectedCounty(e.target.value)} className="form-select">
                        <option value="">-- Select County --</option>
                        {(counties || []).map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {needsDepartment && !isRetailAgency && isEdu && !isDS && !isCoop && !isPm && (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">Assigned Department</label>
                      <select value={assignedDepartmentId} onChange={(e) => setAssignedDepartmentId(e.target.value)} disabled={!!fixedDepartmentId} className="form-select disabled:opacity-60">
                        <option value="" disabled>Select Department</option>
                        {departments.map(dept => (
                          <option key={dept.id} value={dept.id}>{dept.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {branches.length > 0 && (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-black uppercase text-slate-500 tracking-widest mb-1.5 ml-1">
                        🏢 Assigned Campus / Branch
                      </label>
                      <select
                        value={selectedBranchId}
                        onChange={(e) => setSelectedBranchId(e.target.value)}
                        className="form-select font-medium"
                      >
                        <option value="">All Branches / HQ (Universal School-Wide Access)</option>
                        {branches.map(b => (
                          <option key={b.id} value={b.id}>
                            {b.name} {b.code ? `(${b.code})` : ''} {b.location ? `— ${b.location}` : ''}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-400 font-medium mt-1 ml-1">
                        {selectedBranchId
                          ? 'Restricts this user’s session view and record creation to this campus.'
                          : 'Grants universal access across all branches and campuses.'}
                      </p>
                    </div>
                  )}

                  <div className="md:col-span-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-3 ml-1">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-widest">Per-User Feature Permissions</label>
                        <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Toggle specific module and action rights for {name || 'this user'}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'procurement', label: '🛒 Procurement Hub' },
                        { id: 'billing', label: '🧾 Billing & Invoices' },
                        { id: 'expenses', label: '💰 Expenses & Payments' },
                        { id: 'requisitions', label: '📋 Requisitions' },
                        { id: 'reports', label: '📊 Financial Reports' },
                        { id: 'settings', label: '⚙️ System Settings' }
                      ].map(p => (
                        <label key={p.id} className={`flex items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer ${customPermissions[p.id] !== false ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/20' : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 opacity-60'}`}>
                          <input
                            type="checkbox"
                            checked={customPermissions[p.id] !== false}
                            onChange={() => setCustomPermissions(prev => ({ ...prev, [p.id]: prev[p.id] === false ? true : false }))}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className={`text-[10px] font-bold uppercase tracking-tight ${customPermissions[p.id] !== false ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-400'}`}>
                            {p.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-2xl border border-amber-100 dark:border-amber-800/30">
                  <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-widest mb-1">Access Note</p>
                  <p className="text-[11px] text-amber-600/80 dark:text-amber-500/80 leading-relaxed italic">Changes to roles or departments may affect system permissions and data visibility for this user.</p>
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 bg-slate-50 dark:bg-slate-900/50 px-8 py-6 flex justify-end items-center gap-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={onClose} className="btn-secondary h-12 px-8">Discard</button>
            <button type="submit" className="btn-primary h-12 px-10 shadow-lg shadow-indigo-100 dark:shadow-none">Apply Unit Records</button>
          </div>
        </form>

      </div>
      <style>{`
        .form-input, .form-select { display: block; width: 100%; border-radius: 1rem; border: 1px solid #e2e8f0; padding: 0.75rem 1rem; background-color: #fff; font-size: 0.875rem; transition: all 0.2s; color: #1e293b; outline: none; }
        .dark .form-input, .dark .form-select { border-color: #334155; background-color: #0f172a; color: #fff; }
        .btn-primary { background-color: #4f46e5; color: #fff; font-weight: 700; padding: 0.5rem 1.5rem; border-radius: 1rem; border: none; cursor: pointer; transition: all 0.2s; text-transform: uppercase; font-size: 10px; letter-spacing: 0.05em; }
        .btn-secondary { background-color: #fff; color: #475569; font-weight: 700; padding: 0.5rem 1rem; border-radius: 1rem; border: 1px solid #e2e8f0; cursor: pointer; transition: all 0.2s; text-transform: uppercase; font-size: 10px; letter-spacing: 0.05em; }
        .dark .btn-secondary { background-color: #1e293b; color: #cbd5e1; border-color: #334155; }
        .animate-fade-in-up { animation: fadeInUp 0.3s ease-out; }
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
