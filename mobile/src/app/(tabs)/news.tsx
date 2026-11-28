import React, { useMemo, useState } from 'react';
import { View, Pressable, ScrollView, TextInput, ActivityIndicator, Dimensions, Image } from 'react-native';
import { Text } from '@/components/ui/text';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { TabsLayoutHeader } from '@/components/Header';
import { useNewsSearch } from '@/hooks/useSearch';
import { useDebounce } from '@/hooks/useDebounce';
import { useColorScheme } from '@/hooks/use-theme-color';
import { COLORS } from '@/theme/colors';
import { NEWS_FILTERS, type News } from '@/services/news.service';

const { width } = Dimensions.get('window');
const isTablet = width >= 768;

const IMAGE_HEIGHT = 170;

function NewsCard({
  item,
  getCategoryColor,
  getCategoryIcon,
  colors,
}: {
  item: News;
  getCategoryColor: (c?: string) => string;
  getCategoryIcon: (c?: string) => keyof typeof Feather.glyphMap;
  colors: Record<string, string>;
}) {
  const [imageError, setImageError] = useState(false);
  const imageUrl = item.image_url?.trim();
  const showImage = imageUrl && imageUrl.startsWith('http') && !imageError;

  return (
    <Pressable
      className="bg-card rounded-2xl mb-4 border border-border shadow-sm overflow-hidden active:opacity-95"
      onPress={() => router.push(`/news-detail?id=${item.id}`)}
    >
      {/* Top: Image */}
      <View className="w-full overflow-hidden bg-muted/30" style={{ height: IMAGE_HEIGHT }}>
        {showImage ? (
          <Image
            source={{ uri: imageUrl! }}
            style={{ width: '100%', height: IMAGE_HEIGHT, alignSelf: 'stretch' }}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <View
            className="w-full h-full justify-center items-center"
            style={{ backgroundColor: getCategoryColor(item.category) }}
          >
            <Feather name={getCategoryIcon(item.category)} size={48} color="#FFFFFF" />
          </View>
        )}
      </View>
      {/* Bottom: Content */}
      <View className="p-4">
        {item.category && item.category !== 'News' && (
          <View className="flex-row justify-between items-center mb-2">
            <View
              className="px-3 py-1 rounded-lg self-start"
              style={{ backgroundColor: `${getCategoryColor(item.category)}20` }}
            >
              <Text
                className="text-xs font-semibold"
                style={{ color: getCategoryColor(item.category) }}
              >
                {item.category}
              </Text>
            </View>
            <Text className="text-muted-foreground text-xs shrink-0 ml-2">
              {item.formattedDate || new Date(item.published_at).toLocaleDateString()}
            </Text>
          </View>
        )}
        {(!item.category || item.category === 'News') && (
          <View className="flex-row justify-end mb-2">
            <Text className="text-muted-foreground text-xs">
              {item.formattedDate || new Date(item.published_at).toLocaleDateString()}
            </Text>
          </View>
        )}
        <Text className="text-foreground text-[16.5px] font-extrabold leading-snug mb-1.5" numberOfLines={2}>
          {item.title}
        </Text>
        <Text className="text-muted-foreground text-sm mb-2" numberOfLines={2}>
          {item.excerpt || item.content?.substring(0, 150) + '...'}
        </Text>
        {item.author && (
          <View className="flex-row items-center">
            <Feather name="user" size={12} color={colors.iconGrayDark} />
            <Text className="text-muted-foreground text-xs ml-1" numberOfLines={1}>
              {item.author.name}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export default function NewsScreen() {
  const { colorScheme } = useColorScheme();
  const colors = COLORS[colorScheme];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<(typeof NEWS_FILTERS)[number]>('All');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const { data: news, isLoading, error } = useNewsSearch(debouncedSearch);

  const filteredNews = useMemo(() => {
    if (!news) return [];
    if (selectedFilter === 'All') return news;
    return news.filter((item) => item.category === selectedFilter);
  }, [news, selectedFilter]);

  const getCategoryColor = (category?: string): string => {
    switch (category) {
      case 'Corporate':
        return colors.primaryBright;
      case 'Achievements':
        return colors.accent;
      case 'Training':
        return colors.success;
      case 'Community':
        return colors.info;
      case 'Partnership':
        return colors.purple;
      case 'Events':
        return '#E83E8C';
      case 'Innovation':
        return colors.indigo;
      default:
        return colors.primaryBright;
    }
  };

  const getCategoryIcon = (category?: string): keyof typeof Feather.glyphMap => {
    switch (category) {
      case 'Corporate':
        return 'trending-up';
      case 'Achievements':
        return 'award';
      case 'Training':
        return 'zap';
      case 'Community':
        return 'monitor';
      case 'Partnership':
        return 'users';
      case 'Events':
        return 'calendar';
      case 'Innovation':
        return 'cpu';
      default:
        return 'file-text';
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View className="bg-background">
          <TabsLayoutHeader title="News" variant="navy">
            <View
              style={{ maxWidth: isTablet ? 1200 : '100%', alignSelf: 'center', width: '100%' }}
            >
              <Text className="text-white/80 text-base mb-6">
                Stay updated with the latest from ELIDZ-STP
              </Text>

              {/* Search Bar */}
              <View 
                className="flex-row items-center bg-white/10 border border-white/20 h-12 rounded-full px-4"
              >
                <Feather name="search" size={20} color="rgba(255,255,255,0.7)" />
                <TextInput
                  className="flex-1 ml-3 text-base text-white"
                  placeholder="Search news..."
                  placeholderTextColor="rgba(255,255,255,0.5)"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <Pressable 
                    onPress={() => setSearchQuery('')} 
                    className="ml-2"
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Feather name="x" size={18} color="rgba(255,255,255,0.7)" />
                  </Pressable>
                )}
              </View>
            </View>
          </TabsLayoutHeader>
        </View>

        {/* News List */}
        <View 
          className="mt-6"
          style={{ 
            paddingHorizontal: isTablet ? 24 : 20,
            maxWidth: isTablet ? 1200 : '100%',
            alignSelf: 'center',
            width: '100%'
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            className="mb-4"
            contentContainerStyle={{ paddingRight: 8 }}
          >
            {NEWS_FILTERS.map((filter) => {
              const selected = selectedFilter === filter;
              return (
                <Pressable
                  key={filter}
                  className={`px-4 py-2.5 rounded-lg mr-3 active:opacity-90 ${
                    selected ? 'bg-primary' : 'bg-card border border-border'
                  }`}
                  onPress={() => setSelectedFilter(filter)}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      selected ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {filter}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {isLoading ? (
            <View className="items-center py-12">
              <ActivityIndicator size="large" color={colors.primary} />
              <Text className="text-muted-foreground mt-4">Loading news...</Text>
            </View>
          ) : error ? (
            <View className="items-center py-12 bg-card rounded-2xl border border-destructive">
              <Feather name="alert-circle" size={48} color="#EF4444" />
              <Text className="text-destructive text-base mt-4 text-center font-medium">
                Failed to load news
              </Text>
              <Text className="text-muted-foreground text-sm mt-2 text-center">
                Please try again later
              </Text>
            </View>
          ) : filteredNews.length === 0 ? (
            <View className="items-center py-12 bg-card rounded-2xl border border-border border-dashed">
              <Feather name="file-text" size={48} color={colors.iconGray} />
              <Text className="text-muted-foreground text-base mt-4 text-center font-medium">
                {searchQuery || selectedFilter !== 'All' ? 'No news found' : 'No news available'}
              </Text>
              <Text className="text-muted-foreground text-sm mt-2 text-center">
                {searchQuery || selectedFilter !== 'All'
                  ? 'Try another category or search term'
                  : 'Check back soon for updates'}
              </Text>
            </View>
          ) : (
            filteredNews.map((item) => (
              <NewsCard
                key={item.id}
                item={item}
                getCategoryColor={getCategoryColor}
                getCategoryIcon={getCategoryIcon}
                colors={colors}
              />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

