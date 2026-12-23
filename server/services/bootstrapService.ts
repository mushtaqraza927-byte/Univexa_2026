import type { AuthenticatedUser } from '../types/api.ts';
import { formatShortDate, formatShortTime, getSupabaseAdmin } from '../utils/supabaseAdmin.ts';

const EXCLUDED_STUDENT_DIRECTORY_EMAILS = new Set([
  'admin.univexa@gmail.com',
  'neuralnest92@gmail.com',
  'mushtaqraza927@gmail.com',
  'bh2546149@gmail.com',
]);

const isExcludedStudentDirectoryEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return EXCLUDED_STUDENT_DIRECTORY_EMAILS.has(email.trim().toLowerCase());
};

export const buildWorkspaceBootstrap = async (user: AuthenticatedUser) => {
  const supabase = getSupabaseAdmin();

  const [
    settingsRes,
    collegesRes,
    notificationsRes,
    materialsRes,
    bookmarksRes,
    groupsRes,
    groupMembersRes,
    groupRequestsRes,
    postsRes,
    commentsRes,
    likesRes,
    projectsRes,
    projectMembersRes,
    projectRequestsRes,
    eventsRes,
    eventRegsRes,
    placementsRes,
    placementAppsRes,
  ] = await Promise.all([
    supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('colleges').select('*').order('created_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('study_materials').select('*').order('created_at', { ascending: false }),
    supabase.from('material_bookmarks').select('material_id').eq('user_id', user.id),
    supabase.from('community_groups').select('*').order('created_at', { ascending: false }),
    supabase.from('community_members').select('community_id, user_id'),
    supabase.from('community_join_requests').select('*').order('created_at', { ascending: false }),
    supabase.from('community_posts').select('*').order('created_at', { ascending: false }),
    supabase.from('community_comments').select('*').order('created_at', { ascending: true }),
    supabase.from('community_post_likes').select('post_id, user_id'),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('project_members').select('*').order('joined_at', { ascending: true }),
    supabase.from('project_join_requests').select('*').order('created_at', { ascending: false }),
    supabase.from('events').select('*').order('created_at', { ascending: false }),
    supabase.from('event_registrations').select('event_id, user_id'),
    supabase.from('placement_opportunities').select('*').order('created_at', { ascending: false }),
    supabase.from('placement_applications').select('opportunity_id').eq('user_id', user.id),
  ]);

  // Announcements: strictly isolated to user's college (or all for admin)
  let announcementsRows: Array<Record<string, unknown>> = [];
  if (user.role === 'admin') {
    const { data } = await supabase
      .from('college_announcements')
      .select('*')
      .order('published_at', { ascending: false });
    announcementsRows = data ?? [];
  } else if (user.collegeId) {
    const { data } = await supabase
      .from('college_announcements')
      .select('*')
      .eq('college_id', user.collegeId)
      .order('published_at', { ascending: false });
    announcementsRows = data ?? [];
  }

  // Student Profile + Skills + Goals
  let studentProfile = {
    name: user.fullName,
    email: user.email,
    college: user.collegeName,
    branch: '',
    semester: '',
    section: '',
    rollNo: '',
    cgpa: '',
    bio: '',
    skills: [] as Array<{ name: string; level: 'Beginner' | 'Intermediate' | 'Advanced' }>,
    goals: [] as Array<{
      id: string;
      title: string;
      targetCompany: string;
      timeline: string;
      progress: number;
    }>,
  };

  if (user.role === 'student') {
    const [spRes, skillsRes, goalsRes] = await Promise.all([
      supabase.from('student_profiles').select('*').eq('user_id', user.id).maybeSingle(),
      supabase.from('student_skills').select('skill_name, level').eq('user_id', user.id),
      supabase.from('career_goals').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
    ]);

    const sp = spRes.data;
    studentProfile = {
      name: user.fullName,
      email: user.email,
      college: sp?.college_name || user.collegeName,
      branch: sp?.branch || '',
      semester: sp?.semester || '',
      section: sp?.section || '',
      rollNo: sp?.roll_number || '',
      cgpa: sp?.cgpa || '',
      bio: sp?.bio || '',
      skills: (skillsRes.data ?? []).map((s) => ({
        name: s.skill_name,
        level: s.level as 'Beginner' | 'Intermediate' | 'Advanced',
      })),
      goals: (goalsRes.data ?? []).map((g) => ({
        id: g.id,
        title: g.title,
        targetCompany: g.target_company,
        timeline: g.timeline,
        progress: g.progress,
      })),
    };
  }

  // Staff Profile
  let staffProfile = {
    name: user.fullName,
    email: user.email,
    department: '',
    college: user.collegeName,
  };
  if (user.role === 'staff') {
    const { data: stp } = await supabase
      .from('staff_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();
    if (stp) {
      staffProfile = {
        name: user.fullName,
        email: user.email,
        department: stp.department || '',
        college: stp.college_name || user.collegeName,
      };
    }
  }

  // College Profile (if associated with a college)
  let collegeProfile = {
    name: user.collegeName,
    code: '',
    location: '',
    accreditation: '',
    website: '',
    placementEmail: '',
    departments: [] as string[],
    about: '',
  };
  const allColleges = collegesRes.data ?? [];
  const matchedCollege = allColleges.find((c) => c.id === user.collegeId);
  if (matchedCollege) {
    collegeProfile = {
      name: matchedCollege.college_name || '',
      code: matchedCollege.aishe_code || '',
      location: matchedCollege.location || '',
      accreditation: matchedCollege.accreditation || '',
      website: matchedCollege.website || '',
      placementEmail: matchedCollege.placement_email || '',
      departments: matchedCollege.departments || [],
      about: matchedCollege.description || '',
    };
  }

  // Role-gated institutional collections
  let authorizedStaff: Array<Record<string, unknown>> = [];
  let authorizedStudents: Array<Record<string, unknown>> = [];
  let registeredStudents: Array<Record<string, unknown>> = [];
  let classStudents: Array<Record<string, unknown>> = [];

  if (user.role === 'college' || user.role === 'admin' || user.role === 'staff') {
    const collegeScopeId = user.collegeId;
    if (user.role === 'college' || user.role === 'admin') {
      const staffQuery = supabase.from('authorized_staff').select('*').order('created_at', { ascending: false });
      const stuQuery = supabase.from('authorized_students').select('*').order('created_at', { ascending: false });
      if (user.role === 'college' && collegeScopeId) {
        staffQuery.eq('college_id', collegeScopeId);
        stuQuery.eq('college_id', collegeScopeId);
      }
      const [asRes, astuRes] = await Promise.all([staffQuery, stuQuery]);
      authorizedStaff = (asRes.data ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        department: s.department,
        assignedClasses: s.assigned_classes ?? [],
        designation: s.designation,
        status: s.status,
      }));
      authorizedStudents = (astuRes.data ?? []).map((st) => ({
        id: st.id,
        name: st.name,
        email: st.email,
        rollNo: st.roll_no,
        branch: st.branch,
        semester: st.semester,
        section: st.section,
        status: st.status,
      }));
    }

    // Class records & private mentor notes (NEVER sent to students)
    const csrQuery = supabase.from('class_student_records').select('*').order('roll_no', { ascending: true });
    const notesQuery = supabase.from('mentor_notes').select('*').order('updated_at', { ascending: false });
    if (user.role !== 'admin' && collegeScopeId) {
      csrQuery.eq('college_id', collegeScopeId);
      notesQuery.eq('college_id', collegeScopeId);
    }
    const [csrRes, notesRes] = await Promise.all([csrQuery, notesQuery]);
    const latestNoteByRecord = new Map<string, string>();
    for (const n of notesRes.data ?? []) {
      if (n.class_student_record_id && !latestNoteByRecord.has(n.class_student_record_id)) {
        latestNoteByRecord.set(n.class_student_record_id, n.note);
      }
    }
    classStudents = (csrRes.data ?? []).map((r) => ({
      id: r.id,
      rollNo: r.roll_no,
      name: r.name,
      classSection: r.class_section,
      attendancePct: Number(r.attendance_pct),
      cgpa: Number(r.cgpa),
      assignmentsDone: r.assignments_done,
      assignmentsTotal: r.assignments_total,
      careerReadinessPct: Number(r.career_readiness_pct),
      hackathonsJoined: r.hackathons_joined,
      skills: r.skills ?? [],
      mentorNote: latestNoteByRecord.get(r.id) ?? '',
    }));
  }

  // Registered students directory:
  // - Students & Admins see active registered students across all colleges (for cross-college project teams).
  // - Staff & College admins stay strictly scoped to their own institution.
  // - Private academic CGPA is omitted for peer rows when requested by a student.
  const collegeNameById = new Map<string, string>(
    allColleges.map((c) => [c.id as string, (c.college_name as string) || ''])
  );

  const stuProfilesQuery = supabase
    .from('student_profiles')
    .select('*, profiles!inner(id, full_name, email, role, account_status)')
    .eq('profiles.role', 'student');
  if ((user.role === 'college' || user.role === 'staff') && user.collegeId) {
    stuProfilesQuery.eq('college_id', user.collegeId);
  }

  const [
    { data: stuProfiles },
    { data: activeStudentProfiles },
    { data: allStaffProfiles },
    { data: allAuthorizedStaff },
  ] = await Promise.all([
    stuProfilesQuery,
    user.role === 'student' || user.role === 'admin'
      ? supabase
          .from('profiles')
          .select('id, full_name, email, account_status, created_at')
          .eq('role', 'student')
          .eq('account_status', 'Active')
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    supabase.from('staff_profiles').select('user_id'),
    supabase.from('authorized_staff').select('email'),
  ]);

  const staffUserIds = new Set<string>(
    (allStaffProfiles ?? [])
      .map((s) => s.user_id as string | undefined)
      .filter((id): id is string => Boolean(id))
  );
  const staffEmails = new Set<string>(
    (allAuthorizedStaff ?? [])
      .map((s) => (typeof s.email === 'string' ? s.email.trim().toLowerCase() : ''))
      .filter(Boolean)
  );

  const isExcludedFromStudentDirectory = (
    userId?: string | null,
    email?: string | null
  ): boolean => {
    if (userId && staffUserIds.has(userId)) return true;
    const normalizedEmail = email ? email.trim().toLowerCase() : '';
    if (!normalizedEmail) return false;
    return isExcludedStudentDirectoryEmail(normalizedEmail) || staffEmails.has(normalizedEmail);
  };

  const visibleStuProfiles = (stuProfiles ?? []).filter((sp) => {
    const prof = sp.profiles as unknown as {
      email?: string;
      role?: string;
      account_status?: string;
    } | null;
    if (prof?.role && prof.role !== 'student') {
      return false;
    }
    if (isExcludedFromStudentDirectory(sp.user_id as string | undefined, prof?.email)) {
      return false;
    }
    if (user.role === 'student' && prof?.account_status && prof.account_status !== 'Active') {
      return false;
    }
    return true;
  });

  const stuProfileUserIds = new Set<string>(visibleStuProfiles.map((sp) => sp.user_id as string));
  const extraProfileRows = (activeStudentProfiles ?? []).filter(
    (p) =>
      typeof p.id === 'string' &&
      !stuProfileUserIds.has(p.id) &&
      !isExcludedFromStudentDirectory(p.id, p.email as string | undefined)
  );
  const allStuUserIds = [
    ...visibleStuProfiles.map((sp) => sp.user_id as string),
    ...extraProfileRows.map((p) => p.id as string),
  ];

  const skillsMap = new Map<string, Array<{ name: string; level: string }>>();
  const eventsCountMap = new Map<string, number>();

  if (allStuUserIds.length > 0) {
    const { data: allStuSkills } = await supabase
      .from('student_skills')
      .select('user_id, skill_name, level')
      .in('user_id', allStuUserIds);
    for (const sk of allStuSkills ?? []) {
      const list = skillsMap.get(sk.user_id) ?? [];
      list.push({ name: sk.skill_name, level: sk.level });
      skillsMap.set(sk.user_id, list);
    }
  }

  for (const reg of eventRegsRes.data ?? []) {
    eventsCountMap.set(reg.user_id, (eventsCountMap.get(reg.user_id) ?? 0) + 1);
  }

  registeredStudents = [
    ...visibleStuProfiles.map((sp) => {
      const prof = sp.profiles as unknown as {
        id: string;
        full_name: string;
        email: string;
      };
      const resolvedCollege =
        sp.college_name || (sp.college_id ? collegeNameById.get(sp.college_id) || '' : '');
      return {
        id: sp.user_id,
        studentKey: sp.user_id,
        name: prof?.full_name || 'Student',
        email: prof?.email || '',
        rollNo: sp.roll_number || '',
        college: resolvedCollege,
        branch: sp.branch || '',
        semester: sp.semester || '',
        section: sp.section || '',
        cgpa: user.role === 'student' && sp.user_id !== user.id ? '' : sp.cgpa || '',
        bio: sp.bio || '',
        skills: skillsMap.get(sp.user_id) ?? [],
        eventsJoinedCount: eventsCountMap.get(sp.user_id) ?? 0,
        registeredAt: formatShortDate(sp.created_at),
      };
    }),
    ...extraProfileRows.map((p) => {
      const uid = p.id as string;
      return {
        id: uid,
        studentKey: uid,
        name: (p.full_name as string) || 'Student',
        email: (p.email as string) || '',
        rollNo: '',
        college: '',
        branch: '',
        semester: '',
        section: '',
        cgpa: '',
        bio: '',
        skills: skillsMap.get(uid) ?? [],
        eventsJoinedCount: eventsCountMap.get(uid) ?? 0,
        registeredAt: formatShortDate(p.created_at as string | undefined),
      };
    }),
  ];

  // Admin-only governance queues
  let platformUsers: Array<Record<string, unknown>> = [];
  let reportedItems: Array<Record<string, unknown>> = [];
  let suspiciousOpportunities: Array<Record<string, unknown>> = [];
  let activityLogs: Array<Record<string, unknown>> = [];

  if (user.role === 'admin') {
    const [usersRes, reportsRes, suspRes, logsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, email, role, account_status, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('moderation_reports').select('*').order('created_at', { ascending: false }),
      supabase.from('suspicious_opportunities').select('*').order('created_at', { ascending: false }),
      supabase
        .from('platform_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    const { data: memberships } = await supabase
      .from('college_memberships')
      .select('user_id, colleges(college_name)');
    const orgMap = new Map<string, string>();
    for (const m of memberships ?? []) {
      const c = m.colleges as unknown as { college_name?: string } | null;
      if (c?.college_name) orgMap.set(m.user_id, c.college_name);
    }

    platformUsers = (usersRes.data ?? []).map((u) => ({
      id: u.id,
      name: u.full_name || u.email,
      email: u.email,
      role: u.role,
      organization: orgMap.get(u.id) || (u.role === 'admin' ? 'Univexa Trust & Governance' : 'Unassigned'),
      status: u.account_status === 'Suspended' ? 'Suspended' : 'Active',
      joinedOn: formatShortDate(u.created_at),
    }));

    reportedItems = (reportsRes.data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      reportedBy: r.reported_by_name,
      reason: r.reason,
      date: formatShortDate(r.created_at),
      targetAuthor: r.target_author,
      excerpt: r.excerpt,
      status: r.status,
    }));

    suspiciousOpportunities = (suspRes.data ?? []).map((o) => ({
      id: o.id,
      title: o.title,
      source: o.source,
      flagReason: o.flag_reason,
      submittedOn: formatShortDate(o.created_at),
      externalUrl: o.external_url,
      riskLevel: o.risk_level,
      status: o.status,
      reportedBy: o.reported_by_label || undefined,
    }));

    activityLogs = (logsRes.data ?? []).map((l) => ({
      id: l.id,
      event: l.event,
      time: `${formatShortDate(l.created_at)} · ${formatShortTime(l.created_at)}`,
    }));
  }

  // Transform Study Materials (filtered by approval visibility)
  const bookmarkedIds = new Set((bookmarksRes.data ?? []).map((b) => b.material_id));
  const studyMaterials = (materialsRes.data ?? [])
    .filter((m) => {
      if (m.approval_status === 'Approved') return true;
      if (m.uploaded_by === user.id || user.role === 'admin') return true;
      if ((user.role === 'staff' || user.role === 'college') && user.collegeId && m.college_id === user.collegeId) {
        return true;
      }
      return false;
    })
    .map((m) => ({
      id: m.id,
      title: m.title,
      subject: m.subject,
      semester: m.semester,
      college: m.college_name || 'Univexa Network',
      author: m.author_name,
      authorRole: m.author_role,
      ownerKey: m.uploaded_by,
      resourceType: m.resource_type,
      uploadedAt: formatShortDate(m.created_at),
      downloads: m.downloads,
      approved: m.approval_status === 'Approved',
      summary: m.description,
      bookmarked: bookmarkedIds.has(m.id),
      fileName: m.file_name || undefined,
      fileSize: m.file_size ? Number(m.file_size) : undefined,
      fileMimeType: m.mime_type || undefined,
    }));

  // Transform Communities
  const membersByCommunity = new Map<string, string[]>();
  for (const cm of groupMembersRes.data ?? []) {
    const list = membersByCommunity.get(cm.community_id) ?? [];
    list.push(cm.user_id);
    membersByCommunity.set(cm.community_id, list);
  }
  const reqsByCommunity = new Map<string, Array<Record<string, unknown>>>();
  for (const reqRow of groupRequestsRes.data ?? []) {
    const list = reqsByCommunity.get(reqRow.community_id) ?? [];
    list.push({
      id: reqRow.id,
      applicantKey: reqRow.applicant_id,
      applicantName: reqRow.applicant_name,
      applicantEmail: reqRow.applicant_email,
      applicantCollege: reqRow.applicant_college,
      status: reqRow.status,
      createdAt: formatShortDate(reqRow.created_at),
    });
    reqsByCommunity.set(reqRow.community_id, list);
  }

  const communities = (groupsRes.data ?? []).map((g) => {
    const memberKeys = membersByCommunity.get(g.id) ?? [];
    const isOwnerOrAdmin = g.owner_id === user.id || user.role === 'admin';
    const rawReqs = reqsByCommunity.get(g.id) ?? [];
    const visibleReqs = isOwnerOrAdmin
      ? rawReqs
      : rawReqs.filter((r) => r.applicantKey === user.id);

    return {
      id: g.id,
      name: g.name,
      membersCount: g.members_count,
      category: g.category,
      description: g.description,
      joined: memberKeys.includes(user.id),
      memberKeys,
      joinRequests: visibleReqs,
      ownerKey: g.owner_id,
      ownerEmail: g.owner_email,
      ownerName: g.owner_name,
    };
  });

  // Transform Posts + Likes + Comments
  const commentsByPost = new Map<string, Array<Record<string, unknown>>>();
  for (const c of commentsRes.data ?? []) {
    const list = commentsByPost.get(c.post_id) ?? [];
    list.push({
      id: c.id,
      author: c.author_name,
      authorEmail: c.author_email,
      college: c.college_name,
      text: c.content,
      createdAt: formatShortTime(c.created_at),
    });
    commentsByPost.set(c.post_id, list);
  }
  const likedPostIds = new Set(
    (likesRes.data ?? []).filter((l) => l.user_id === user.id).map((l) => l.post_id)
  );
  const communityPosts = (postsRes.data ?? []).map((p) => ({
    id: p.id,
    author: p.author_name,
    authorEmail: p.author_email,
    college: p.college_name,
    category: p.category,
    communityId: p.community_id || undefined,
    communityName: p.community_name || undefined,
    content: p.content,
    tags: p.tags ?? [],
    imageUrl: p.image_url || undefined,
    createdAt: formatShortDate(p.created_at),
    likes: p.likes_count,
    shares: p.shares_count,
    likedByMe: likedPostIds.has(p.id),
    comments: commentsByPost.get(p.id) ?? [],
  }));

  // Transform Projects + Members + Requests
  const membersByProj = new Map<string, Array<Record<string, unknown>>>();
  for (const pm of projectMembersRes.data ?? []) {
    const list = membersByProj.get(pm.project_id) ?? [];
    list.push({
      memberKey: pm.user_id,
      name: pm.member_name,
      email: pm.member_email,
      college: pm.college_name,
      role: pm.role,
      joinedAt: formatShortDate(pm.joined_at),
    });
    membersByProj.set(pm.project_id, list);
  }
  const reqsByProj = new Map<string, Array<Record<string, unknown>>>();
  for (const pr of projectRequestsRes.data ?? []) {
    const list = reqsByProj.get(pr.project_id) ?? [];
    list.push({
      id: pr.id,
      applicantKey: pr.applicant_id,
      applicantName: pr.applicant_name,
      applicantEmail: pr.applicant_email,
      applicantCollege: pr.applicant_college,
      message: pr.message,
      relevantSkills: pr.relevant_skills,
      reason: pr.reason,
      status: pr.status,
      createdAt: formatShortDate(pr.created_at),
    });
    reqsByProj.set(pr.project_id, list);
  }

  const projects = (projectsRes.data ?? []).map((p) => {
    const members = membersByProj.get(p.id) ?? [];
    const isMember = members.some((m) => m.memberKey === user.id);
    const isOwnerOrAdmin = p.owner_id === user.id || user.role === 'admin';
    const rawReqs = reqsByProj.get(p.id) ?? [];
    const visibleReqs = isOwnerOrAdmin ? rawReqs : rawReqs.filter((r) => r.applicantKey === user.id);

    return {
      id: p.id,
      title: p.title,
      lead: p.lead_name,
      ownerKey: p.owner_id,
      ownerEmail: p.owner_email,
      college: p.college_name,
      domain: p.domain,
      lookingFor: p.looking_for ?? [],
      techStack: p.tech_stack ?? [],
      timeline: p.timeline,
      maxMembers: p.maximum_members,
      teamSize: `${members.length} / ${p.maximum_members} Members`,
      description: p.description,
      status: p.status,
      members,
      joinRequests: visibleReqs,
      createdAt: formatShortDate(p.created_at),
      joined: isMember,
    };
  });

  // Transform Events + Registrations (enforce Intra-College visibility)
  const canViewScopedItem = (
    scope: string | null | undefined,
    collegeId: string | null | undefined,
    createdBy?: string | null
  ) => {
    if (scope !== 'Intra-College') return true;
    if (user.role === 'admin') return true;
    if (createdBy && createdBy === user.id) return true;
    return Boolean(collegeId && user.collegeId && collegeId === user.collegeId);
  };

  const regsByEvent = new Map<string, string[]>();
  for (const er of eventRegsRes.data ?? []) {
    const list = regsByEvent.get(er.event_id) ?? [];
    list.push(er.user_id);
    regsByEvent.set(er.event_id, list);
  }
  const events = (eventsRes.data ?? [])
    .filter((ev) => canViewScopedItem(ev.scope, ev.college_id, ev.created_by))
    .map((ev) => {
      const regKeys = regsByEvent.get(ev.id) ?? [];
      return {
        id: ev.id,
        title: ev.title,
        organizer: ev.organizer,
        type: ev.event_type,
        scope: ev.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College',
        collegeId: ev.college_id ?? null,
        collegeName: ev.college_id ? collegeNameById.get(ev.college_id) || '' : '',
        date: ev.event_date,
        mode: ev.mode,
        registrations: ev.registrations_count,
        capacity: ev.capacity,
        prizeOrOutcome: ev.prize_or_outcome,
        registered: regKeys.includes(user.id),
        registeredByKeys: regKeys,
        formLink: ev.form_link || undefined,
        imageUrl: ev.image_url || undefined,
        description: ev.description,
      };
    });

  // Transform Placements (enforce Intra-College visibility)
  const appliedPlacementIds = new Set((placementAppsRes.data ?? []).map((a) => a.opportunity_id));
  const placements = (placementsRes.data ?? [])
    .filter((pl) => canViewScopedItem(pl.scope, pl.college_id, pl.created_by))
    .map((pl) => ({
      id: pl.id,
      company: pl.company,
      role: pl.role,
      type: pl.opportunity_type,
      scope: pl.scope === 'Intra-College' ? 'Intra-College' : 'Inter-College',
      collegeId: pl.college_id ?? null,
      collegeName: pl.college_id ? collegeNameById.get(pl.college_id) || '' : '',
      location: pl.location,
      stipendOrCtc: pl.stipend_or_ctc,
      deadline: pl.deadline,
      minCgpa: pl.min_cgpa,
      requiredSkills: pl.required_skills ?? [],
      verified: pl.verified,
      applied: appliedPlacementIds.has(pl.id),
    }));

  const announcements = announcementsRows.map((an) => ({
    id: an.id as string,
    title: an.title as string,
    category: an.category as string,
    date: formatShortDate(an.published_at as string),
    author: an.author_name as string,
    college: an.college_name as string,
    summary: an.summary as string,
  }));

  const pendingColleges = allColleges
    .filter((c) => user.role === 'admin' || c.verification_status === 'Approved')
    .map((c) => ({
      id: c.id,
      name: c.college_name,
      location: c.location,
      appliedOn: formatShortDate(c.created_at),
      aisheCode: c.aishe_code,
      officialEmail: c.official_email,
      status: c.verification_status,
    }));

  const settings = settingsRes.data;
  const platformSettings = {
    autoVerifyAishe: settings?.auto_verify_aishe ?? true,
    requireStaffApprovalForResources: settings?.require_staff_approval_for_resources ?? true,
    allowCrossCollegeDirectMessages: settings?.allow_cross_college_direct_messages ?? true,
    maxUploadSizeMb: settings?.max_upload_size_mb ?? 25,
    moderationSensitivity: (settings?.moderation_sensitivity ?? 'Strict') as 'Standard' | 'Strict',
    maintenanceBanner: settings?.maintenance_banner ?? '',
  };

  const notifications = (notificationsRes.data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    detail: n.detail,
    time: formatShortTime(n.created_at),
    read: n.is_read,
  }));

  return {
    user,
    studentProfile,
    staffProfile,
    collegeProfile,
    studyMaterials,
    communities,
    communityPosts,
    projects,
    events,
    placements,
    announcements,
    registeredStudents,
    classStudents,
    authorizedStaff,
    authorizedStudents,
    pendingColleges,
    platformUsers,
    reportedItems,
    suspiciousOpportunities,
    platformSettings,
    notifications,
    activityLogs,
  };
};
