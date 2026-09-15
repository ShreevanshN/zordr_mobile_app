import React, { useState } from 'react';
import { View, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { Crown, Coins, Star, Gift, Zap, ArrowLeft, Trophy, Award, Sparkles } from 'lucide-react-native';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../utils/api';
import { LOYALTY } from '../../utils/endpoints';

import { Layout } from '../../components/ui/layout';
import { Text } from '../../components/ui/text';
import { useStore, RANKS } from '../../context/StoreContext';
import { MysteryCoupon } from '../../components/MysteryCoupon';
import { hapticFeedback } from '../../utils/haptics';

// --- Types ---
interface Reward {
  id: string;
  name: string;
  code: string;
  description: string;
  redeemPrice: number;
  isActive: boolean;
  isUnlocked?: boolean;
}

export default function LoyaltyScreen() {
  const router = useRouter();
  const { stats, authToken, refreshApp } = useStore();
  const currentRankIndex = RANKS.findIndex((r) => r.name === stats.currentRank.name);
  const queryClient = useQueryClient();

  // Fetch Rewards from API
  const { data: rewards = [], isLoading: isRewardsLoading } = useQuery<Reward[]>({
    queryKey: ['loyaltyRewards'],
    queryFn: () => apiFetch(LOYALTY.REWARDS, {}, authToken || ''),
    enabled: !!authToken,
  });

  // Local State for Unlocked Coupons (since API doesn't return user's redeemed rewards here)
  const [unlockedCoupons, setUnlockedCoupons] = useState<Set<string>>(new Set());

  // Redeem Mutation
  const redeemMutation = useMutation({
    mutationFn: (rewardId: string) => {
      console.log('🚀 Initiating Redemption:', { rewardId, body: { rewardId } });
      return apiFetch(LOYALTY.REDEEM, { method: 'POST', body: { rewardId } }, authToken || '');
    },
    onSuccess: (data, rewardId) => {
      console.log('✅ Redemption Successful:', data);
      setUnlockedCoupons((prev) => new Set(prev).add(rewardId));
      
      // Refresh user stats (zCoins) and rewards list after redemption
      queryClient.invalidateQueries({ queryKey: ['loyaltyStatus'] });
      queryClient.invalidateQueries({ queryKey: ['loyaltyRewards'] });
      refreshApp(); // Refresh everything to be sure

      // Animate Coin Deduction
      coinScale.value = withSequence(
        withSpring(1.2),
        withSpring(1)
      );

      hapticFeedback.success();
    },
    onError: (error: any) => {
      hapticFeedback.error();
      // You might want to show an alert here
      console.error('Redemption failed:', error);
    }
  });

  // Animation values
  const coinScale = useSharedValue(1);

  // Breathing Glow Animation
  const glowOpacity = useSharedValue(0.3);
  React.useEffect(() => {
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.3, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const glowStyle = useAnimatedStyle(() => ({ opacity: glowOpacity.value }));
  const coinStyle = useAnimatedStyle(() => ({ transform: [{ scale: coinScale.value }] }));

  const handleUnlock = (rewardId: string, cost: number) => {
    console.log('🔘 Unlock clicked:', { rewardId, cost, userCoins: stats.zCoins });
    if (stats.zCoins >= cost) {
      redeemMutation.mutate(rewardId);
    } else {
      console.log('❌ Insufficient Z-Coins');
      hapticFeedback.error();
      import('react-native').then(({ Alert }) => {
        Alert.alert(
          'Insufficient Z-Coins',
          `You need ${cost - stats.zCoins} more Z-Coins to unlock this mystery reward!`,
          [{ text: 'Got it', style: 'default' }]
        );
      });
    }
  };

  const getIconComponent = (iconName: string, size: number, color: string) => {
    switch (iconName) {
      case 'Star': return <Star size={size} color={color} fill={color} />;
      case 'Award': return <Award size={size} color={color} />;
      case 'Crown': return <Crown size={size} color={color} />;
      case 'Trophy': return <Trophy size={size} color={color} />;
      default: return <Star size={size} color={color} />;
    }
  };

  return (
    <Layout className="flex-1 bg-black" safeArea>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View className="px-6 pt-2 pb-4 flex-row items-center justify-between">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-10 h-10 bg-[#1A1A1A] rounded-full items-center justify-center border border-white/10"
          >
            <ArrowLeft size={20} color="white" />
          </TouchableOpacity>
          <Text className="text-2xl font-black text-white">Loyalty</Text>
        </View>

        {/* Live Z-Coins Balance */}
        <Animated.View style={[coinStyle]} className="bg-[#1A1A1A] px-4 py-2 rounded-full border border-[#FF5500]/30 flex-row items-center gap-2">
          <Coins size={16} color="#FF5500" fill="#FF5500" />
          <Text className="text-[#FF5500] font-black text-lg">{stats.zCoins}</Text>
        </Animated.View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100, paddingTop: 10 }}>
        {/* Rank Card with Glow */}
        <Animated.View entering={FadeInDown.delay(100).springify()} className="mx-6 mb-8 relative">
          <Animated.View style={[glowStyle]} className="absolute inset-0 bg-[#FF5500] rounded-[32px] blur-md" />
          <View className="bg-[#FF5500] p-6 rounded-[32px] relative overflow-hidden border border-white/10">
            {/* Decor */}
            <View className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full" />
            <View className="absolute -bottom-8 -left-8 w-24 h-24 bg-black/10 rounded-full" />

            <View className="flex-row justify-between items-start mb-8">
              <View>
                <Text className="text-white/80 font-bold text-xs uppercase tracking-widest mb-1">Current Rank</Text>
                <Text className="text-white text-4xl font-black italic">{stats.currentRank.name}</Text>
              </View>
              <View className="w-14 h-14 bg-white/20 rounded-full items-center justify-center border border-white/10 backdrop-blur-sm">
                {getIconComponent(stats.currentRank.icon, 32, 'white')}
              </View>
            </View>

            {/* Stats Grid */}
            <View className="flex-row gap-3">
              <View className="flex-1 bg-black/20 rounded-2xl p-3 flex-row items-center gap-3 border border-white/5">
                <View className="bg-white/20 p-2 rounded-full">
                  <Coins size={16} color="#FFF" />
                </View>
                <View>
                  <Text className="text-white font-black text-lg leading-5">{stats.zCoins}</Text>
                  <Text className="text-white/60 text-[10px] font-bold uppercase">Balance</Text>
                </View>
              </View>
              <View className="flex-1 bg-black/20 rounded-2xl p-3 flex-row items-center gap-3 border border-white/5">
                <View className="bg-white/20 p-2 rounded-full">
                  <Crown size={16} color="#FFF" />
                </View>
                <View>
                  <Text className="text-white font-black text-lg leading-5">{stats.weeklyOrders}</Text>
                  <Text className="text-white/60 text-[10px] font-bold uppercase">Orders/Wk</Text>
                </View>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Mystery Coupons Section */}
        <View className="px-6 mb-8">
          <View className="flex-row items-center gap-2 mb-4">
            <Sparkles size={20} color="#FF5500" />
            <Text className="text-xl font-bold text-white">Mystery Reward</Text>
          </View>
          <Text className="text-white/60 text-xs mb-6 -mt-2">Use Z-Coins to unlock exclusive foodie rewards!</Text>

          <View className="flex-row flex-wrap gap-3 justify-between">
            {rewards.map((reward, index) => (
              <Animated.View
                key={reward.id}
                entering={FadeInDown.delay(300 + index * 100).springify()}
              >
                <MysteryCoupon
                  id={reward.id}
                  cost={reward.redeemPrice}
                  reward={{
                    title: reward.name,
                    description: reward.description,
                    type: 'free_item', // Default type for now
                    code: reward.code,
                  }}
                  isUnlocked={reward.isUnlocked || unlockedCoupons.has(reward.id)}
                  canUnlock={stats.zCoins >= reward.redeemPrice}
                  isLoading={redeemMutation.isPending && redeemMutation.variables === reward.id}
                  onUnlock={() => handleUnlock(reward.id, reward.redeemPrice)}
                />
              </Animated.View>
            ))}
            {rewards.length === 0 && !isRewardsLoading && (
              <View className="w-full py-10 items-center justify-center border border-dashed border-white/10 rounded-3xl">
                <Text className="text-white/40 font-bold">No rewards available</Text>
              </View>
            )}
          </View>
        </View>

        {/* Rank Tiers */}
        <View className="px-6 mb-8">
          <Text className="text-lg font-bold text-white mb-4">Rank Tiers</Text>
          <View className="gap-3">
            {RANKS.map((rank, index) => {
              const isUnlocked = index <= currentRankIndex;
              const isCurrent = index === currentRankIndex;
              return (
                <Animated.View
                  key={rank.name}
                  entering={FadeInDown.delay(500 + index * 100)}
                  className={`flex-row items-center justify-between p-4 rounded-2xl border ${isCurrent ? 'bg-[#1A1A1A] border-[#FF5500]' : isUnlocked ? 'bg-[#1A1A1A] border-white/10' : 'opacity-40 border-white/5'
                    }`}
                >
                  <View className="flex-row items-center gap-4">
                    <View className={`w-12 h-12 rounded-full items-center justify-center ${isCurrent ? 'bg-[#FF5500]/20' : 'bg-white/5'}`}>
                      {getIconComponent(rank.icon, 24, isCurrent ? '#FF5500' : 'white')}
                    </View>
                    <View>
                      <Text className={`font-bold text-lg ${isCurrent ? 'text-[#FF5500]' : 'text-white'}`}>{rank.name}</Text>
                      <Text className="text-xs text-gray-500">{rank.minOrders}+ points required</Text>
                    </View>
                  </View>
                  {isCurrent && (
                    <View className="bg-[#FF5500] px-2 py-1 rounded-lg">
                      <Text className="text-white text-[10px] font-bold">CURRENT</Text>
                    </View>
                  )}
                </Animated.View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </Layout>
  );
}
