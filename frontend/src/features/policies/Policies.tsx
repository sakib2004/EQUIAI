import React, { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { colors, radius } from '../../theme/theme';
import { Btn, Card, Chip, Muted, Row, Serif, Split, T } from '../../components/Ui';
import { Empty, Guard } from '../../components/States';
import { api, Policy } from '../../lib/api';
import { fmt, STATUS, useApp, useAsync } from '../../lib/ctx';

/** 12 policy categories — each is a first-class UI surface with a dedicated icon */
export type PolicyCategoryId =
  | 'academic'
  | 'security'
  | 'disciplinary'
  | 'environment'
  | 'equity'
  | 'grievance'
  | 'hr'
  | 'library'
  | 'wellbeing'
  | 'research'
  | 'finance'
  | 'studentlife';

export type CapabilityStatus = 'Existing' | 'Missing' | 'Partial' | 'Unknown';

type CatDef = {
  id: PolicyCategoryId;
  label: string;
  sectionKey: string; // matches policies.section
  blurb: string;
  icon: number; // require() asset id
  match: (p: Policy) => boolean;
};

const CATEGORIES: CatDef[] = [
  {
    id: 'academic',
    label: 'Academic Affairs',
    sectionKey: '1. Academic affairs',
    blurb: 'Calendar, grades, probation, retakes, transfer, advising, and degree completion.',
    icon: require('../../../assets/category-icons/01_academic_affairs.png'),
    match: (p) => (p.section || '').startsWith('1. Academic'),
  },
  {
    id: 'security',
    label: 'Campus Safety, Security & Emergency',
    sectionKey: '2. Campus Safety, Security & Emergency Management',
    blurb: 'Access control, CCTV, emergency preparedness, parking, and campus security.',
    icon: require('../../../assets/category-icons/02_campus_safety_security.png'),
    match: (p) => (p.section || '').startsWith('2. Campus Safety'),
  },
  {
    id: 'disciplinary',
    label: 'Disciplinary Rules & Regulations',
    sectionKey: '3. Disciplinary Rules & Regulations',
    blurb: 'Misconduct, hearings, sanctions, weapons ban, and code of conduct.',
    icon: require('../../../assets/category-icons/03_disciplinary_rules.png'),
    match: (p) => (p.section || '').startsWith('3. Disciplinary'),
  },
  {
    id: 'environment',
    label: 'Environmental Sustainability & Animal Welfare',
    sectionKey: '4. Environmental Sustainability & Animal Welfare',
    blurb: 'Green policy, sustainability, waste, and animal welfare.',
    icon: require('../../../assets/category-icons/04_environmental_sustainability.png'),
    match: (p) => (p.section || '').startsWith('4. Environmental'),
  },
  {
    id: 'equity',
    label: 'Equity, Inclusion, Accessibility & Non-Discrimination',
    sectionKey: '5. Equity, Inclusion, Accessibility & Non-Discrimination',
    blurb: 'Accessibility, equal opportunity, religious accommodation, and free speech.',
    icon: require('../../../assets/category-icons/05_equity_inclusion_accessibility.png'),
    match: (p) => (p.section || '').startsWith('5. Equity'),
  },
  {
    id: 'grievance',
    label: 'Grievance, Appeals & Institutional Redress',
    sectionKey: '6. Grievance, Appeals & Institutional Redress',
    blurb: 'Complaint channels, grievance procedures, and institutional redress.',
    icon: require('../../../assets/category-icons/06_grievance_appeals.png'),
    match: (p) => (p.section || '').startsWith('6. Grievance'),
  },
  {
    id: 'hr',
    label: 'Human Resources & Employment Relations',
    sectionKey: '7. Human Resources & Employment Relations',
    blurb: 'Recruitment, leave, performance, workplace standards, and employee relations.',
    icon: require('../../../assets/category-icons/07_human_resources.png'),
    match: (p) => (p.section || '').startsWith('7. Human Resources'),
  },
  {
    id: 'library',
    label: 'Library, Learning Resources & Digital Governance',
    sectionKey: '8. Library, Learning Resources & Digital Governance',
    blurb: 'Library, Canvas, RDS, digital identity, records, and IT governance.',
    icon: require('../../../assets/category-icons/08_library_learning_resources.png'),
    match: (p) => (p.section || '').startsWith('8. Library'),
  },
  {
    id: 'wellbeing',
    label: 'Physical & Psychological Wellbeing',
    sectionKey: '9. Physical & Psychological Wellbeing',
    blurb: 'Medical centre, counselling, mental health, and campus hygiene.',
    icon: require('../../../assets/category-icons/09_physical_psychological_wellbeing.png'),
    match: (p) => (p.section || '').startsWith('9. Physical'),
  },
  {
    id: 'research',
    label: 'Research, Innovation & Intellectual Property',
    sectionKey: '10. Research, Innovation & Intellectual Property Rights',
    blurb: 'IRB, grants, ethics, IP, generative AI in research, and student research.',
    icon: require('../../../assets/category-icons/10_research_innovation_ip.png'),
    match: (p) => (p.section || '').startsWith('10. Research'),
  },
  {
    id: 'finance',
    label: 'Student Finance & Career Support',
    sectionKey: '11. Student Finance & Career Support',
    blurb: 'Scholarships, tuition refunds, career services, and student employment.',
    icon: require('../../../assets/category-icons/11_student_finance_career.png'),
    match: (p) => (p.section || '').startsWith('11. Student Finance'),
  },
  {
    id: 'studentlife',
    label: 'Student Life, Recreation & Community Engagement',
    sectionKey: '12. Student Life, Recreation & Community Engagement',
    blurb: 'Clubs, sports, events, volunteering, and student representation.',
    icon: require('../../../assets/category-icons/12_student_life_recreation.png'),
    match: (p) => (p.section || '').startsWith('12. Student Life'),
  },
];

/** Parse Status: Existing|Missing|Partial from body first line */
export function parseCapabilityStatus(body: string | null | undefined): CapabilityStatus {
  if (!body) return 'Unknown';
  const m = body.match(/^Status:\s*(Existing|Missing|Partial)/i);
  if (!m) return 'Unknown';
  const s = m[1];
  if (s === 'Existing' || s === 'Missing' || s === 'Partial') return s;
  return 'Unknown';
}

export function statusColor(s: CapabilityStatus): string {
  if (s === 'Existing') return '#3D8B6E';
  if (s === 'Missing') return '#E07A5F';
  if (s === 'Partial') return '#C9A227';
  return '#8A8980';
}

export function statusLabel(s: CapabilityStatus): string {
  return s === 'Unknown' ? 'Status unknown' : s;
}

type SortKey = 'name' | 'code' | 'updated';

function policiesForCategory(all: Policy[], cat: CatDef): Policy[] {
  return all.filter(cat.match);
}

function policySearchBlob(p: Policy) {
  return `${p.code} ${p.name} ${p.section ?? ''} ${p.source_doc ?? ''} ${p.body ?? ''}`.toLowerCase();
}

function filterPolicies(
  list: Policy[],
  q: string,
  source: string | null,
  sort: SortKey,
): Policy[] {
  const query = q.trim().toLowerCase();
  let rows = list;
  if (query) rows = rows.filter((p) => policySearchBlob(p).includes(query));
  if (source) rows = rows.filter((p) => (p.source_doc || '') === source);
  rows = [...rows].sort((a, b) => {
    if (sort === 'code') return a.code.localeCompare(b.code);
    if (sort === 'updated') return (b.updated_at || '').localeCompare(a.updated_at || '');
    return a.name.localeCompare(b.name);
  });
  return rows;
}

/** Simple dropdown menu */
function FilterDropdown({
  label,
  valueLabel,
  options,
  onSelect,
}: {
  label: string;
  valueLabel: string;
  options: { value: string | null; label: string }[];
  onSelect: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ minWidth: 140, flexGrow: 1, flexBasis: 140 }}>
      <T size={11} color={colors.muted} style={{ marginBottom: 4 }}>{label}</T>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${valueLabel}`}
        onPress={() => setOpen(true)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: colors.border,
          backgroundColor: colors.white,
          minHeight: 42,
        }}
      >
        <T size={13} w="semi" numberOfLines={1} style={{ flex: 1 }}>{valueLabel}</T>
        <T size={12} color={colors.muted}>▾</T>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.4)', justifyContent: 'center', padding: 20 }}
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation?.()}
            style={{
              backgroundColor: colors.white,
              borderRadius: 16,
              maxHeight: '70%',
              maxWidth: 420,
              width: '100%',
              alignSelf: 'center',
              overflow: 'hidden',
            }}
          >
            <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <T size={14} w="semi">{label}</T>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              {options.map((o) => {
                const selected = o.label === valueLabel || (o.value === null && valueLabel.startsWith('All'));
                return (
                  <TouchableOpacity
                    key={String(o.value) + o.label}
                    onPress={() => {
                      onSelect(o.value);
                      setOpen(false);
                    }}
                    style={{
                      paddingVertical: 13,
                      paddingHorizontal: 16,
                      backgroundColor: selected ? colors.track : 'transparent',
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <T size={13} w={selected ? 'semi' : 'reg'}>{o.label}</T>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <View style={{ padding: 12 }}>
              <Btn sm variant="outline" title="Close" onPress={() => setOpen(false)} block />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SearchBar({
  value,
  onChangeText,
  placeholder = 'Search policies by name, code, or keyword…',
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ flex: 1, minWidth: 180 }}>
      <T size={11} color={colors.muted} style={{ marginBottom: 4 }}>Search</T>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderWidth: 1.5,
          borderColor: focus ? colors.ink : colors.border,
          backgroundColor: focus ? '#fff' : colors.field,
          borderRadius: radius.md,
          paddingHorizontal: 12,
          minHeight: 42,
        }}
      >
        <T size={14} color={colors.muted}>⌕</T>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#A5A49D"
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={{ flex: 1, fontSize: 13, color: colors.ink, paddingVertical: 10 }}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {value ? (
          <TouchableOpacity onPress={() => onChangeText('')} accessibilityLabel="Clear search">
            <T size={12} color={colors.muted}>Clear</T>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

export function PoliciesList() {
  const { go, mid, tick, params } = useApp();
  const { width } = useWindowDimensions();
  const cols = width >= 900 ? 4 : width >= 620 ? 3 : 2;

  const initialCat = (params?.category as PolicyCategoryId | undefined) || null;
  const [categoryId, setCategoryId] = useState<PolicyCategoryId | null>(initialCat);
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>('name');

  const st = useAsync(async () => {
    const p = await api.policies();
    return { p };
  }, [tick]);

  const activeCat = useMemo(
    () => CATEGORIES.find((c) => c.id === categoryId) || null,
    [categoryId],
  );

  const sources = useMemo(() => {
    const p = st.data?.p || [];
    const set = new Set<string>();
    p.forEach((x) => { if (x.source_doc) set.add(x.source_doc); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [st.data?.p]);

  const sourceOptions = useMemo(
    () => [{ value: null, label: 'All evidence types' }, ...sources.map((s) => ({ value: s, label: s }))],
    [sources],
  );

  const sortOptions: { value: string | null; label: string }[] = [
    { value: 'name', label: 'Sort: Name' },
    { value: 'code', label: 'Sort: Code' },
    { value: 'updated', label: 'Sort: Recently updated' },
  ];

  const categoryOptions = useMemo(
    () => [
      { value: null, label: 'All capabilities' },
      ...CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
    ],
    [],
  );

  const clearFilters = () => {
    setQuery('');
    setSource(null);
    setSort('name');
  };

  const toolbar = (
    <View style={{ marginBottom: 18, gap: 10 }}>
      <SearchBar value={query} onChangeText={setQuery} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {!activeCat ? (
          <FilterDropdown
            label="Topic"
            valueLabel={categoryOptions.find((o) => o.value === categoryId)?.label || 'All capabilities'}
            options={categoryOptions}
            onSelect={(v) => setCategoryId((v as PolicyCategoryId | null) || null)}
          />
        ) : null}
        <FilterDropdown
          label="Evidence"
          valueLabel={source || 'All evidence types'}
          options={sourceOptions}
          onSelect={setSource}
        />
        <FilterDropdown
          label="Sort"
          valueLabel={sortOptions.find((o) => o.value === sort)?.label || 'Sort: Name'}
          options={sortOptions}
          onSelect={(v) => setSort((v as SortKey) || 'name')}
        />
      </View>
      {(query || source || sort !== 'name') ? (
        <TouchableOpacity onPress={clearFilters} style={{ alignSelf: 'flex-start' }}>
          <T size={12} w="semi" color={colors.muted}>Reset search & filters</T>
        </TouchableOpacity>
      ) : null}
    </View>
  );

  /** ---------- Category hub (12 boxes) ---------- */
  if (!activeCat) {
    return (
      <View style={{ width: '100%' }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 16,
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <View style={{ flex: 1, minWidth: 200 }}>
            <T size={13} color={colors.muted} style={{ marginBottom: 2 }}>Browse</T>
            <Serif size={mid ? 30 : 26}>Existing policy</Serif>
            <Muted size={13} style={{ marginTop: 6, maxWidth: 480 }}>
              Browse existing university policies by area. Each provision shows Status and Evidence Type.
            </Muted>
          </View>
          <Btn sm title="+ New request" onPress={() => go('new')} />
        </View>

        {toolbar}

        <Guard s={st}>
          {({ p }) => {
            const filteredCats = CATEGORIES.filter((cat) => {
              const related = filterPolicies(policiesForCategory(p, cat), query, source, sort);
              // If searching/filtering, hide empty topics
              if (query.trim() || source) return related.length > 0;
              return true;
            });

            if (!filteredCats.length) {
              return (
                <Empty
                  title="No matching capabilities"
                  text="Try another search term or clear the source filter."
                  action={<Btn sm variant="outline" title="Reset filters" onPress={clearFilters} />}
                />
              );
            }

            // When user is searching, also offer a flat list of matching policies
            const flatMatches = (query.trim() || source)
              ? filterPolicies(p, query, source, sort)
              : [];

            return (
              <View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
                  {filteredCats.map((cat) => {
                    const related = filterPolicies(policiesForCategory(p, cat), query, source, sort);
                    const tileW = `${100 / cols}%` as `${number}%`;
                    return (
                      <View key={cat.id} style={{ width: tileW, padding: 6 }}>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`${cat.label}. ${related.length} policies`}
                          activeOpacity={0.88}
                          onPress={() => setCategoryId(cat.id)}
                          style={{
                            backgroundColor: colors.white,
                            borderRadius: 16,
                            borderWidth: 1.5,
                            borderColor: colors.border,
                            paddingVertical: 16,
                            paddingHorizontal: 14,
                            minHeight: 132,
                            justifyContent: 'space-between',
                          }}
                        >
                          <View>
                            <View
                              style={{
                                width: 44,
                                height: 44,
                                borderRadius: 12,
                                backgroundColor: colors.track,
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginBottom: 10,
                                overflow: 'hidden',
                              }}
                            >
                              <Image
                                source={cat.icon}
                                style={{ width: 40, height: 40 }}
                                resizeMode="contain"
                                accessibilityLabel=""
                              />
                            </View>
                            <T size={14} w="semi" style={{ marginBottom: 4 }}>{cat.label}</T>
                            <Muted size={12} lh={17} numberOfLines={2}>{cat.blurb}</Muted>
                          </View>
                          <Row style={{ marginTop: 12, justifyContent: 'space-between', alignItems: 'center' }}>
                            <T size={11} color={colors.muted}>
                              {related.length} polic{related.length === 1 ? 'y' : 'ies'}
                            </T>
                            <T size={12} color={colors.muted}>Open →</T>
                          </Row>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>

                {flatMatches.length > 0 ? (
                  <View style={{ marginTop: 22 }}>
                    <Serif size={18} style={{ marginBottom: 10 }}>
                      Matching policies ({flatMatches.length})
                    </Serif>
                    <Card>
                      {flatMatches.map((x, i) => (
                        <TouchableOpacity
                          key={x.id}
                          activeOpacity={0.85}
                          onPress={() => go('policy', { id: x.id })}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 14,
                            paddingVertical: 14,
                            borderBottomWidth: i === flatMatches.length - 1 ? 0 : 1,
                            borderBottomColor: colors.border,
                          }}
                        >
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Row style={{ gap: 8, alignItems: 'center', marginBottom: 2, flexWrap: 'wrap' }}>
                              <T w="semi" style={{ flexShrink: 1 }}>{x.code} · {x.name}</T>
                              {(() => {
                                const st = parseCapabilityStatus(x.body);
                                return (
                                  <View style={{
                                    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
                                    backgroundColor: statusColor(st) + '22',
                                    borderWidth: 1, borderColor: statusColor(st) + '55',
                                  }}>
                                    <T size={10} w="semi" color={statusColor(st)}>{statusLabel(st)}</T>
                                  </View>
                                );
                              })()}
                            </Row>
                            <T size={12} color={colors.muted} numberOfLines={2}>
                              {x.section ? `${x.section} · ` : ''}
                              {x.source_doc || 'Evidence not specified'}
                            </T>
                          </View>
                          <T size={12} color={colors.muted}>View →</T>
                        </TouchableOpacity>
                      ))}
                    </Card>
                  </View>
                ) : null}
              </View>
            );
          }}
        </Guard>
      </View>
    );
  }

  /** ---------- Category detail ---------- */
  return (
    <View style={{ width: '100%' }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: 16,
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <View style={{ flex: 1, minWidth: 200 }}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Back to all policy areas"
            onPress={() => setCategoryId(null)}
            style={{ marginBottom: 8, alignSelf: 'flex-start' }}
          >
            <T size={13} w="semi" color={colors.muted}>← All areas</T>
          </TouchableOpacity>
          <Row style={{ gap: 10, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: colors.track,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              <Image
                source={activeCat.icon}
                style={{ width: 36, height: 36 }}
                resizeMode="contain"
              />
            </View>
            <Serif size={mid ? 28 : 24}>{activeCat.label}</Serif>
          </Row>
          <Muted size={13}>{activeCat.blurb}</Muted>
        </View>
        <Btn sm title="+ New request" onPress={() => go('new')} />
      </View>

      {toolbar}

      <Guard s={st}>
        {({ p }) => {
          const rows = filterPolicies(policiesForCategory(p, activeCat), query, source, sort);

          if (!rows.length) {
            return (
              <Empty
                title="No policies match"
                text="Try another search or reset filters. You can also go back to all topics."
                action={
                  <Row style={{ gap: 8, flexWrap: 'wrap' }}>
                    <Btn sm variant="outline" title="Reset filters" onPress={clearFilters} />
                    <Btn sm variant="outline" title="← All areas" onPress={() => setCategoryId(null)} />
                  </Row>
                }
              />
            );
          }

          return (
            <Card>
              <Muted size={12} style={{ marginBottom: 8 }}>{rows.length} result{rows.length === 1 ? '' : 's'}</Muted>
              {rows.map((x, i) => (
                <TouchableOpacity
                  key={x.id}
                  activeOpacity={0.85}
                  onPress={() => go('policy', { id: x.id })}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 14,
                    paddingVertical: 14,
                    borderBottomWidth: i === rows.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Row style={{ gap: 8, alignItems: 'center', marginBottom: 2, flexWrap: 'wrap' }}>
                      <T w="semi" style={{ flexShrink: 1 }}>{x.code} · {x.name}</T>
                      {(() => {
                        const st = parseCapabilityStatus(x.body);
                        return (
                          <View style={{
                            paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
                            backgroundColor: statusColor(st) + '22',
                            borderWidth: 1, borderColor: statusColor(st) + '55',
                          }}>
                            <T size={10} w="semi" color={statusColor(st)}>{statusLabel(st)}</T>
                          </View>
                        );
                      })()}
                    </Row>
                    <T size={12} color={colors.muted} numberOfLines={2}>
                      Evidence: {x.source_doc || 'Not specified'} · v{x.current_version}
                    </T>
                  </View>
                  <T size={12} color={colors.muted}>View →</T>
                </TouchableOpacity>
              ))}
            </Card>
          );
        }}
      </Guard>
    </View>
  );
}

export function PolicyDetail() {
  const { params, go, mid, tick } = useApp();
  const st = useAsync(async () => {
    const [p, v, r] = await Promise.all([
      api.policy(params.id),
      api.versions(params.id),
      api.requests().then((all) => all.filter((x) => x.policy_id === params.id)),
    ]);
    return { p, v, r };
  }, [params.id, tick]);

  return (
    <Guard s={st}>
      {({ p, v, r }) => (
        <View>
          <TouchableOpacity onPress={() => go('policies')} style={{ marginBottom: 10, alignSelf: 'flex-start' }}>
            <T size={13} w="semi" color={colors.muted}>← Policies</T>
          </TouchableOpacity>
          <Row style={{ gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip tone="neutral">{p.code}</Chip>
            {(() => {
              const st = parseCapabilityStatus(p.body);
              return (
                <View style={{
                  paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
                  backgroundColor: statusColor(st) + '22',
                  borderWidth: 1, borderColor: statusColor(st) + '66',
                }}>
                  <T size={11} w="semi" color={statusColor(st)}>{statusLabel(st)}</T>
                </View>
              );
            })()}
          </Row>
          <Serif size={mid ? 30 : 26} style={{ marginBottom: 6 }}>{p.name}</Serif>
          <Muted size={13} style={{ marginBottom: 6 }}>
            {p.section || 'Capability'} · Version {p.current_version}
          </Muted>
          <Muted size={12} style={{ marginBottom: 18 }}>
            Evidence Type: {p.source_doc || 'Not specified'}
          </Muted>

          <Split
            wide={!!mid}
            a={
              <>
                <Card style={{ marginBottom: 16 }}>
                  <Row style={{ gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    <Serif size={18}>Capability provision</Serif>
                    <Chip tone="green">Latest version</Chip>
                  </Row>
                  <T size={13} lh={21}>{p.body}</T>
                </Card>
                <Card>
                  <Serif size={18} style={{ marginBottom: 10 }}>Modification requests</Serif>
                  {r.length === 0 ? (
                    <Muted size={13}>No change has been requested for this policy yet.</Muted>
                  ) : (
                    r.map((x) => (
                      <TouchableOpacity
                        key={x.id}
                        onPress={() => go('request', { id: x.id })}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                          paddingVertical: 8,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <T size={13} w="semi">{x.title}</T>
                          <T size={12} color={colors.muted}>{x.initiator_name} · {fmt(x.created_at)}</T>
                        </View>
                        <Chip tone={STATUS[x.status].tone}>{STATUS[x.status].label}</Chip>
                      </TouchableOpacity>
                    ))
                  )}
                </Card>
              </>
            }
            b={
              <View style={{ width: mid ? 260 : undefined }}>
                <Card style={{ marginBottom: 16 }}>
                  <Serif size={16} style={{ marginBottom: 12 }}>Version history</Serif>
                  {v.map((x) => (
                    <View key={x.id} style={{ marginBottom: 10 }}>
                      <Row style={{ justifyContent: 'space-between' }}>
                        <T size={13} w="semi">v{x.version} · {fmt(x.effective_at)}</T>
                        {x.version === p.current_version ? <Chip tone="green">Latest</Chip> : null}
                      </Row>
                      <T size={12} color={colors.muted}>{x.change_summary}</T>
                    </View>
                  ))}
                </Card>
                <Card tone="amber" style={{ marginBottom: 16, padding: 14 }}>
                  <T size={12} w="semi" color={colors.amber} style={{ marginBottom: 4 }}>Restriction note</T>
                  <T size={12} color={colors.muted}>
                    If a request is Executive-initiated, students cannot view restricted materials or internal meeting notes.
                  </T>
                </Card>
                <Btn block title="Suggest a change" onPress={() => go('new', { policyId: p.id })} />
              </View>
            }
          />
        </View>
      )}
    </Guard>
  );
}
