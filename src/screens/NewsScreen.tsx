import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getHealthNewsApi } from '@/src/service/health-news';
import type { HealthNewsItemDto } from '@/src/model/dto';

export default function NewsScreen() {
  const [news, setNews] = useState<HealthNewsItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadNews = useCallback(async () => {
    setError('');
    try {
      const items = await getHealthNewsApi(50);
      setNews(items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load news');
      setNews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadNews();
    } finally {
      setRefreshing(false);
    }
  }, [loadNews]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.title}>Health News</Text>
        <Text style={styles.subtitle}>Latest health articles and updates</Text>

        {loading ? (
          <View style={styles.loader}>
            <ActivityIndicator color="#0f766e" />
            <Text style={styles.loaderText}>Loading news...</Text>
          </View>
        ) : null}

        {!loading &&
          news.map((item) => (
            <Pressable
              key={`${item.url}-${item.title}`}
              style={styles.card}
              onPress={() => {
                void Linking.openURL(item.url);
              }}
            >
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardSummary}>{item.summary ?? 'Tap to read full article'}</Text>
              <Text style={styles.cardFooter}>{item.source}</Text>
            </Pressable>
          ))}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f3f8f8',
  },
  content: {
    padding: 24,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0b3d3b',
  },
  subtitle: {
    color: '#54716f',
  },
  loader: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d7e7e6',
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
  loaderText: {
    color: '#0f766e',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d7e7e6',
    padding: 12,
    gap: 8,
  },
  cardTitle: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '700',
  },
  cardSummary: {
    color: '#334155',
    fontSize: 13,
    lineHeight: 19,
  },
  cardFooter: {
    color: '#475569',
    fontSize: 12,
  },
  error: {
    color: '#b91c1c',
  },
});
