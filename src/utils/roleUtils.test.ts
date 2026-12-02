import test from 'node:test';
import assert from 'node:assert/strict';
import {
    isChamaInstitution,
    isCommunityInstitution,
    getAdminRoleForInstitution,
    isEduInstitution,
    isSchoolInstitution,
    isHigherEdInstitution,
    formatRoleDisplayName,
    getRolesForInstitution
} from './roleUtils.ts';

test('isChamaInstitution and isCommunityInstitution detect Chama & Savings Groups', () => {
    const chamaInst = {
        id: 'inst_chama_1',
        name: 'Umoja Savings',
        institutionType: 'Community' as const,
        category: 'Chama/Savings Group',
        businessSubType: 'Chama/Savings Group'
    };
    const selfHelpInst = {
        id: 'inst_shg_1',
        name: 'Bidii Self Help',
        institutionType: 'Community' as const,
        category: 'Self Help / Savings Group'
    };
    const propertyInst = {
        id: 'inst_pm_1',
        name: 'Sunrise Real Estate',
        institutionType: 'Property Management' as const,
        category: 'Real Estate'
    };

    assert.equal(isChamaInstitution(chamaInst), true);
    assert.equal(isCommunityInstitution(chamaInst), true);
    assert.equal(isChamaInstitution(selfHelpInst), true);
    assert.equal(isCommunityInstitution(selfHelpInst), true);
    assert.equal(isChamaInstitution(propertyInst), false);
    assert.equal(isCommunityInstitution(propertyInst), false);
});

test('getAdminRoleForInstitution returns community_admin for Chama/Community and campaign_admin for Political Campaign', () => {
    assert.equal(
        getAdminRoleForInstitution({
            institutionType: 'Community',
            category: 'Chama/Savings Group',
            businessSubType: 'Chama/Savings Group'
        }),
        'community_admin'
    );
    assert.equal(
        getAdminRoleForInstitution({
            institutionType: 'Political Campaign',
            category: 'Political Campaign Management'
        }),
        'campaign_admin'
    );
    assert.equal(
        getAdminRoleForInstitution({
            institutionType: 'Community',
            category: 'Political Strategy'
        }),
        'campaign_admin'
    );
});

test('Chama with school/teacher keywords in name is never classified as an educational school', () => {
    const teachersChama = {
        id: 'inst_teachers_chama',
        name: 'Primary Teachers Chama',
        institutionType: 'Community' as const,
        category: 'Chama/Savings Group',
        businessSubType: 'Chama/Savings Group'
    };
    const staffSavings = {
        id: 'inst_staff_savings',
        name: 'High School Staff Savings Group',
        institutionType: 'Community' as const,
        category: 'Savings Group'
    };

    assert.equal(isEduInstitution(teachersChama), false);
    assert.equal(isSchoolInstitution(teachersChama), false);
    assert.equal(isHigherEdInstitution(teachersChama), false);
    assert.equal(isEduInstitution(staffSavings), false);
    assert.equal(isSchoolInstitution(staffSavings), false);
});

test('formatRoleDisplayName and getRolesForInstitution support Chama & Community roles cleanly', () => {
    const chamaInst: any = {
        id: 'inst_chama_2',
        name: 'Mwangaza Chama',
        institutionType: 'Community',
        category: 'Chama/Savings Group',
        businessSubType: 'Chama/Savings Group'
    };

    assert.equal(formatRoleDisplayName('community_admin', chamaInst), 'Chama / Group Admin');
    assert.equal(formatRoleDisplayName('treasurer', chamaInst), 'Group Treasurer');
    assert.equal(formatRoleDisplayName('secretary', chamaInst), 'Group Secretary');
    assert.equal(formatRoleDisplayName('member', chamaInst), 'Group Member');

    const roles = getRolesForInstitution(chamaInst);
    assert.ok(roles.includes('community_admin'));
    assert.ok(!roles.includes('teacher'));
});
