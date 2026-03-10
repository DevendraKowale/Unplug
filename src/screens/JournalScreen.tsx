import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, ScrollView,
  StyleSheet, Pressable, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenHeader from '@/components/ScreenHeader';
import Card         from '@/components/Card';
import Button       from '@/components/Button';
import { useJournalStore, JournalEntry } from '@/store/useJournalStore';
import { MOOD_EMOJI, MOOD_LABEL } from '@/utils/moodEmoji';
import theme from '@/theme';

const MOODS = [1, 2, 3, 4, 5] as const;

export default function JournalScreen() {
  const insets  = useSafeAreaInsets();
  const { entries, addEntry, deleteEntry, _loadFromStorage } = useJournalStore();
  const [content, setContent] = useState('');
  const [mood,    setMood]    = useState<1|2|3|4|5>(3);

  useEffect(() => { _loadFromStorage(); }, []);

  const handleSave = () => {
    if (!content.trim()) { Alert.alert('Empty entry', 'Write something first.'); return; }
    addEntry({ content: content.trim(), mood });
    setContent('');
    setMood(3);
  };

  const handleDelete = (entry: JournalEntry) => {
    Alert.alert('Delete entry?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(entry.id) },
    ]);
  };

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <ScreenHeader title="Journal" subtitle="How are you feeling offline?" />

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Entry composer */}
        <Card style={styles.composer}>
          <TextInput
            style={styles.input}
            placeholder="Write a reflection…"
            placeholderTextColor={theme.colors.text.tertiary}
            multiline
            value={content}
            onChangeText={setContent}
          />

          <Text style={styles.moodLabel}>Mood</Text>
          <View style={styles.moodRow}>
            {MOODS.map((m) => (
              <Pressable
                key={m}
                style={[styles.moodBtn, mood === m && styles.moodBtnActive]}
                onPress={() => setMood(m)}
              >
                <Text style={styles.moodEmoji}>{MOOD_EMOJI[m]}</Text>
                <Text style={[styles.moodText, mood === m && styles.moodTextActive]}>
                  {MOOD_LABEL[m]}
                </Text>
              </Pressable>
            ))}
          </View>

          <Button label="Save Entry" onPress={handleSave} style={styles.saveBtn} />
        </Card>

        {/* Past entries */}
        {entries.map((e) => (
          <Card key={e.id} style={styles.entryCard}>
            <View style={styles.entryHeader}>
              <Text style={styles.entryDate}>
                {new Date(e.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </Text>
              <Text style={styles.entryMood}>{MOOD_EMOJI[e.mood]}</Text>
              <Pressable onPress={() => handleDelete(e)} hitSlop={8}>
                <Text style={styles.deleteBtn}>✕</Text>
              </Pressable>
            </View>
            <Text style={styles.entryContent}>{e.content}</Text>
          </Card>
        ))}

        {entries.length === 0 && (
          <Text style={styles.empty}>No entries yet. Write your first reflection above.</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root:           { flex: 1, backgroundColor: theme.colors.background },
  scroll:         { padding: theme.spacing[5], gap: theme.spacing[4] },
  composer:       {},
  input:          { minHeight: 100, fontSize: theme.fontSize.md, color: theme.colors.text.primary, textAlignVertical: 'top', marginBottom: theme.spacing[4] },
  moodLabel:      { fontSize: theme.fontSize.sm, fontWeight: '600', color: theme.colors.text.secondary, marginBottom: theme.spacing[2] },
  moodRow:        { flexDirection: 'row', justifyContent: 'space-between', marginBottom: theme.spacing[4] },
  moodBtn:        { alignItems: 'center', padding: theme.spacing[2], borderRadius: theme.borderRadius.md, flex: 1 },
  moodBtnActive:  { backgroundColor: theme.colors.primary[100] },
  moodEmoji:      { fontSize: 24 },
  moodText:       { fontSize: theme.fontSize.xs, color: theme.colors.text.tertiary, marginTop: 2 },
  moodTextActive: { color: theme.colors.primary[600], fontWeight: '600' },
  saveBtn:        {},
  entryCard:      {},
  entryHeader:    { flexDirection: 'row', alignItems: 'center', marginBottom: theme.spacing[2] },
  entryDate:      { fontSize: theme.fontSize.sm, color: theme.colors.text.secondary, fontWeight: '600', flex: 1 },
  entryMood:      { fontSize: 18, marginRight: theme.spacing[3] },
  deleteBtn:      { fontSize: theme.fontSize.sm, color: theme.colors.text.tertiary },
  entryContent:   { fontSize: theme.fontSize.md, color: theme.colors.text.primary, lineHeight: theme.fontSize.md * 1.6 },
  empty:          { textAlign: 'center', color: theme.colors.text.tertiary, fontSize: theme.fontSize.md, marginTop: theme.spacing[8] },
});
