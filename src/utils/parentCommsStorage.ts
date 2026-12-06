import { apiService } from '../services/apiService';

const extractRecordsFromIms = (rows: any[], imsId: string, moduleKey: string): any[] => {
    const match = (rows || []).find(
        (r: any) => r && (r.id === imsId || r.moduleId === moduleKey || r.module_id === moduleKey)
    );
    if (!match) return [];
    const container = match.stateData || match.state_data || match.data || match.settings || {};
    if (Array.isArray(container)) return container;
    if (Array.isArray(container.records)) return container.records;
    return [];
};

const mergeById = (base: any[], incoming: any[]): any[] => {
    const map = new Map<string, any>();
    [...base, ...incoming].forEach(item => {
        if (item?.id) map.set(String(item.id), item);
    });
    return Array.from(map.values());
};

export const fetchSchoolCommunications = async (instId: string): Promise<any[]> => {
    if (!instId) return [];
    const imsId = `ims_school_communications_${instId}`;
    const [imsRows, legacyRows] = await Promise.all([
        apiService.fetchModuleRecords<any>('institution_module_states', instId).catch(() => []),
        apiService.fetchModuleRecords<any>('school_communications', instId).catch(() => []),
    ]);
    const fromIms = extractRecordsFromIms(imsRows || [], imsId, 'school_communications');
    return mergeById(Array.isArray(legacyRows) ? legacyRows : [], fromIms);
};

export const saveSchoolCommunication = async (instId: string, record: any): Promise<void> => {
    if (!instId || !record?.id) return;
    const imsId = `ims_school_communications_${instId}`;
    const current = await fetchSchoolCommunications(instId).catch(() => []);
    const updated = mergeById(current, [record]);
    const payload = { records: updated };

    await apiService.saveModuleRecord('institution_module_states', {
        id: imsId,
        institution_id: instId,
        institutionId: instId,
        module_id: 'school_communications',
        moduleId: 'school_communications',
        moduleName: 'School Communications',
        status: 'active',
        data: payload,
        settings: payload,
        stateData: payload,
        updated_at: new Date().toISOString(),
    });
};

export const fetchParentPortalActivity = async (instId: string): Promise<any[]> => {
    if (!instId) return [];
    const imsId = `ims_parent_portal_activity_${instId}`;
    const [imsRows, legacyRows] = await Promise.all([
        apiService.fetchModuleRecords<any>('institution_module_states', instId).catch(() => []),
        apiService.fetchModuleRecords<any>('parent_portal_activity', instId).catch(() => []),
    ]);
    const fromIms = extractRecordsFromIms(imsRows || [], imsId, 'parent_portal_activity');
    return mergeById(Array.isArray(legacyRows) ? legacyRows : [], fromIms);
};

export const saveParentPortalActivity = async (instId: string, record: any): Promise<void> => {
    if (!instId || !record?.id) return;
    const imsId = `ims_parent_portal_activity_${instId}`;
    const current = await fetchParentPortalActivity(instId).catch(() => []);
    const updated = mergeById(current, [record]);
    const payload = { records: updated };

    await apiService.saveModuleRecord('institution_module_states', {
        id: imsId,
        institution_id: instId,
        institutionId: instId,
        module_id: 'parent_portal_activity',
        moduleId: 'parent_portal_activity',
        moduleName: 'Parent Portal Activity',
        status: 'active',
        data: payload,
        settings: payload,
        stateData: payload,
        updated_at: new Date().toISOString(),
    });
};

export type CommReactionMap = Record<string, { likes: string[]; dislikes: string[] }>;

export const fetchCommReactions = async (instId: string): Promise<CommReactionMap> => {
    if (!instId) return {};
    const imsId = `ims_school_comm_reactions_${instId}`;
    const imsRows = await apiService.fetchModuleRecords<any>('institution_module_states', instId).catch(() => []);
    const match = (imsRows || []).find(
        (r: any) => r && (r.id === imsId || r.moduleId === 'school_comm_reactions' || r.module_id === 'school_comm_reactions')
    );
    const container = match?.stateData || match?.state_data || match?.data || match?.settings || {};
    return (container?.reactions && typeof container.reactions === 'object') ? container.reactions : {};
};

export const toggleCommReaction = async (
    instId: string,
    itemId: string,
    userId: string,
    type: 'like' | 'dislike'
): Promise<CommReactionMap> => {
    if (!instId || !itemId || !userId) return {};
    const current = await fetchCommReactions(instId).catch(() => ({} as CommReactionMap));
    const entry = current[itemId] || { likes: [], dislikes: [] };
    let likes = Array.isArray(entry.likes) ? [...entry.likes] : [];
    let dislikes = Array.isArray(entry.dislikes) ? [...entry.dislikes] : [];

    if (type === 'like') {
        const had = likes.includes(userId);
        likes = had ? likes.filter(id => id !== userId) : [...likes, userId];
        dislikes = dislikes.filter(id => id !== userId);
    } else {
        const had = dislikes.includes(userId);
        dislikes = had ? dislikes.filter(id => id !== userId) : [...dislikes, userId];
        likes = likes.filter(id => id !== userId);
    }

    const updated: CommReactionMap = { ...current, [itemId]: { likes, dislikes } };
    const payload = { reactions: updated };
    await apiService.saveModuleRecord('institution_module_states', {
        id: `ims_school_comm_reactions_${instId}`,
        institution_id: instId,
        institutionId: instId,
        module_id: 'school_comm_reactions',
        moduleId: 'school_comm_reactions',
        moduleName: 'School Communication Reactions',
        status: 'active',
        data: payload,
        settings: payload,
        stateData: payload,
        updated_at: new Date().toISOString(),
    });
    return updated;
};
