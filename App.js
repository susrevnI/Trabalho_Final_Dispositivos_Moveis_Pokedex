import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, useColorScheme, FlatList, Image, Pressable, RefreshControl,
    ScrollView, StatusBar, StyleSheet, Text, TextInput, View,
} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, DarkTheme as NavDarkTheme, DefaultTheme as NavLightTheme, useTheme as useNavTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';

const Stack = createNativeStackNavigator();
const API = 'https://pokeapi.co/api/v2';
const PAGE_SIZE = 30;

const palettes = {
  light: { background: '#F6F7FB', surface: '#FFFFFF', text: '#202431', muted: '#747B8C', border: '#E6E8EF', accent: '#E94343', soft: '#FDECEC', input: '#FFFFFF' },
  dark: { background: '#111318', surface: '#1B1E26', text: '#F4F5F8', muted: '#A2A8B7', border: '#2D323D', accent: '#FF6666', soft: '#382326', input: '#1B1E26' },
};

const typeColors = {
  normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C',
  grass: '#7AC74C', ice: '#96D9D6', fighting: '#C22E28', poison: '#A33EA1',
  ground: '#E2BF65', flying: '#A98FF3', psychic: '#F95587', bug: '#A6B91A',
  rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC', dark: '#705746',
  steel: '#B7B7CE', fairy: '#D685AD',
};

const POKEMON_TYPES = [
  { id: 'all', label: 'Todos' },
  { id: 'normal', label: 'Normal' },
  { id: 'fire', label: 'Fogo' },
  { id: 'water', label: 'Água' },
  { id: 'electric', label: 'Elétrico' },
  { id: 'grass', label: 'Planta' },
  { id: 'ice', label: 'Gelo' },
  { id: 'fighting', label: 'Lutador' },
  { id: 'poison', label: 'Veneno' },
  { id: 'ground', label: 'Terra' },
  { id: 'flying', label: 'Voador' },
  { id: 'psychic', label: 'Psíquico' },
  { id: 'bug', label: 'Inseto' },
  { id: 'rock', label: 'Pedra' },
  { id: 'ghost', label: 'Fantasma' },
  { id: 'dragon', label: 'Dragão' },
  { id: 'dark', label: 'Sombrio' },
  { id: 'steel', label: 'Aço' },
  { id: 'fairy', label: 'Fada' },
];

const titleCase = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
const pokemonId = (url) => Number(url.split('/').filter(Boolean).pop());
const imageFor = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

function AppInner() {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState('system');
  const [modeLoaded, setModeLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('pokedex-theme')
      .then((saved) => { if (['system', 'light', 'dark'].includes(saved)) setMode(saved); })
      .catch(() => {})
      .finally(() => setModeLoaded(true));
  }, []);

  const changeMode = useCallback(async (next) => {
    setMode(next);
    try { await AsyncStorage.setItem('pokedex-theme', next); } catch (_) {}
  }, []);

  const resolved = mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
  const colors = palettes[resolved];
  const navTheme = useMemo(() => ({
    ...(resolved === 'dark' ? NavDarkTheme : NavLightTheme),
    colors: {
      ...(resolved === 'dark' ? NavDarkTheme.colors : NavLightTheme.colors),
      background: colors.background, card: colors.surface, text: colors.text,
      border: colors.border, primary: colors.accent,
    },
  }), [resolved, colors]);

  if (!modeLoaded) {
    return <View style={[styles.loadingScreen, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.accent} /></View>;
  }

  return (
    <NavigationContainer theme={navTheme}>
      <ExpoStatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="Home" options={{ title: 'Pokédex', headerRight: () => <ThemePicker mode={mode} onChange={changeMode} colors={colors} /> }}>
          {(props) => <HomeScreen {...props} colors={colors} />}
        </Stack.Screen>
        <Stack.Screen name="Details" options={{ title: 'Pokémon' }}>
          {(props) => <DetailsScreen {...props} colors={colors} />}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function ThemePicker({ mode, onChange, colors }) {
  const options = [{ value: 'system', label: 'Auto' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }];
  return (
    <View style={[styles.themePicker, { backgroundColor: colors.background, borderColor: colors.border }]}>
      {options.map((item) => (
        <Pressable key={item.value} onPress={() => onChange(item.value)}
          style={[styles.themeOption, mode === item.value && { backgroundColor: colors.accent }]}>
          <Text style={[styles.themeOptionText, { color: mode === item.value ? '#FFFFFF' : colors.muted }]}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function HomeScreen({ navigation, colors }) {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [nextAvailable, setNextAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedTypes, setSelectedTypes] = useState([]);

  const fetchPage = useCallback(async (start, replace = false) => {
    if (start > 0) setLoadingMore(true);
    else if (!replace) setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API}/pokemon?limit=${PAGE_SIZE}&offset=${start}`);
      if (!response.ok) throw new Error('Não foi possível carregar os Pokémon.');
      const data = await response.json();
      const normalized = data.results.map((p) => ({ name: p.name, id: pokemonId(p.url) }));
      setItems((old) => replace || start === 0 ? normalized : [...old, ...normalized]);
      setOffset(start + normalized.length);
      setNextAvailable(Boolean(data.next));
    } catch (e) {
      setError('Falha ao conectar à PokéAPI. Verifique sua internet e tente novamente.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchPage(0); }, [fetchPage]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) => p.name.includes(q) || String(p.id) === q);
  }, [items, query]);

  const filterByType = async (type) => {
    if (type === 'all') {
      setSelectedTypes([]);
      setQuery('');
      setItems([]);
      setOffset(0);
      setNextAvailable(true);
      await fetchPage(0, true);
      return;
    }

    const newTypes = selectedTypes.includes(type)
      ? selectedTypes.filter((t) => t !== type)
      : [...selectedTypes, type];

    setSelectedTypes(newTypes);
    setQuery('');
    setLoading(true);
    setError('');

    try {
      if (newTypes.length === 0) {
        await fetchPage(0, true);
        return;
      }

      const responses = await Promise.all(
        newTypes.map((t) => fetch(`${API}/type/${t}`))
      );

      if (responses.some((response) => !response.ok)) {
        throw new Error('Erro ao buscar tipos');
      }

      const results = await Promise.all(
        responses.map((response) => response.json())
      );

      const pokemonSets = results.map((data) =>
        new Set(
          data.pokemon.map(({ pokemon }) => pokemonId(pokemon.url))
        )
      );

      // Mantém apenas os Pokémon que aparecem em TODOS os tipos selecionados.
      const matchingIds = [...pokemonSets[0]].filter((id) =>
        pokemonSets.every((set) => set.has(id))
      );

      // Recupera os nomes dos Pokémon encontrados.
      const pokemonNames = new Map();

      results.forEach((data) => {
        data.pokemon.forEach(({ pokemon }) => {
          const id = pokemonId(pokemon.url);
          pokemonNames.set(id, pokemon.name);
        });
      });

      const pokemonList = matchingIds
        .map((id) => ({
          id,
          name: pokemonNames.get(id),
        }))
        .sort((a, b) => a.id - b.id);

      setItems(pokemonList);
      setOffset(0);
      setNextAvailable(false);
    } catch (error) {
      setError(
        'Não foi possível carregar os Pokémon. Verifique sua conexão.'
      );
    } finally {
      setLoading(false);
    }
  };

  const refresh = () => {
    setRefreshing(true);
    fetchPage(0, true);
  };

  const loadMore = () => {
    if (!loadingMore && nextAvailable && !query.trim() && selectedTypes.length === 0) fetchPage(offset);
  };

  const renderPokemon = ({ item }) => (
    <Pressable
      onPress={() => navigation.navigate('Details', { id: item.id, name: item.name })}
      style={({ pressed }) => [styles.pokemonCard, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.78 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={`Ver detalhes de ${item.name}`}
    >
      <View style={[styles.pokemonImageWrap, { backgroundColor: colors.soft }]}>
        <Image source={{ uri: imageFor(item.id) }} style={styles.pokemonImage} resizeMode="contain" />
      </View>
      <View style={styles.cardText}>
        <Text style={[styles.pokemonNumber, { color: colors.muted }]}>#{String(item.id).padStart(3, '0')}</Text>
        <Text style={[styles.pokemonName, { color: colors.text }]} numberOfLines={1}>{titleCase(item.name)}</Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
    </Pressable>
  );

  return (
    <SafeAreaView 
    edges={['left', 'right', 'bottom']}  
    style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.intro}>
        <Text style={[styles.headline, { color: colors.text }]}>Encontre seu Pokémon.</Text>
        <Text style={[styles.subheadline, { color: colors.muted }]}>Explore a Pokédex, um Pokémon por vez.</Text>
      </View>
      <View style={[styles.searchBox, { backgroundColor: colors.input, borderColor: colors.border }]}>
        <Text style={{ fontSize: 18, color: colors.muted, marginRight: 9 }}>⌕</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nome ou número"
          placeholderTextColor={colors.muted}
          style={[styles.searchInput, { color: colors.text }]}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar Pokémon por nome ou número"
        />
        {query.length > 0 && <Pressable onPress={() => setQuery('')}><Text style={{ color: colors.muted, fontSize: 18 }}>×</Text></Pressable>}
      </View>
      <View style={styles.typeFiltersContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.typeFilters}
          style={styles.typeFiltersScroll}
        >
          {POKEMON_TYPES.map((type) => {
            const selected = type.id === 'all'
              ? selectedTypes.length === 0
              : selectedTypes.includes(type.id);

            return (
              <Pressable
                key={type.id}
                onPress={() => filterByType(type.id)}
                style={[
                  styles.typeFilterButton,
                  {
                    backgroundColor: selected
                      ? colors.accent
                      : colors.surface,
                    borderColor: selected
                      ? colors.accent
                      : colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: selected ? '#FFFFFF' : colors.text,
                    fontWeight: '700',
                    fontSize: 12,
                  }}
                >
                  {type.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.stateText, { color: colors.muted }]}>
            Carregando Pokémon…
          </Text>
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Ops, algo deu errado.</Text>
          <Text style={[styles.stateText, { color: colors.muted }]}>{error}</Text>
          <ActionButton label="Tentar novamente" onPress={() => fetchPage(0, true)} colors={colors} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.centerState}>
          <Text style={[styles.stateTitle, { color: colors.text }]}>Nenhum resultado</Text>
          <Text style={[styles.stateText, { color: colors.muted }]}>Tente outro nome ou número entre os Pokémon carregados.</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderPokemon}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
          ListFooterComponent={!query.trim() && nextAvailable ? (
            <Pressable onPress={loadMore} disabled={loadingMore} style={[styles.loadMore, { borderColor: colors.border }]}>
              {loadingMore ? <ActivityIndicator color={colors.accent} /> : <Text style={[styles.loadMoreText, { color: colors.accent }]}>Carregar mais Pokémon</Text>}
            </Pressable>
          ) : <View style={{ height: 20 }} />}
        />
      )}
    </SafeAreaView>
  );
}

function ActionButton({ label, onPress, colors }) {
  return <Pressable onPress={onPress} style={[styles.actionButton, { backgroundColor: colors.accent }]}><Text style={styles.actionButtonText}>{label}</Text></Pressable>;
}

function DetailsScreen({ route, colors }) {
  const { id, name } = route.params;
  const [pokemon, setPokemon] = useState(null);
  const [species, setSpecies] = useState(null);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    setError('');
    setPokemon(null);
    try {
      const [pRes, sRes] = await Promise.all([
        fetch(`${API}/pokemon/${id}`),
        fetch(`${API}/pokemon-species/${id}`),
      ]);
      if (!pRes.ok) throw new Error('Não foi possível carregar os detalhes.');
      const pData = await pRes.json();
      setPokemon(pData);
      if (sRes.ok) setSpecies(await sRes.json());
    } catch (_) {
      setError('Não foi possível carregar os detalhes. Verifique sua conexão e tente novamente.');
    }
  }, [id]);

  useEffect(() => { loadDetails(); }, [loadDetails]);

  const description = useMemo(() => {
    if (!species?.flavor_text_entries) return '';
    const entry = species.flavor_text_entries.find((x) => x.language?.name === 'pt-br')
      || species.flavor_text_entries.find((x) => x.language?.name === 'en');
    return entry ? entry.flavor_text.replace(/[\n\f]/g, ' ').replace(/\s+/g, ' ') : '';
  }, [species]);

  if (!pokemon && !error) return <View style={[styles.centerState, { backgroundColor: colors.background }]}><ActivityIndicator size="large" color={colors.accent} /><Text style={[styles.stateText, { color: colors.muted }]}>Carregando detalhes…</Text></View>;
  if (error) return <View style={[styles.centerState, { backgroundColor: colors.background }]}><Text style={[styles.stateTitle, { color: colors.text }]}>Não foi possível abrir</Text><Text style={[styles.stateText, { color: colors.muted }]}>{error}</Text><ActionButton label="Tentar novamente" onPress={loadDetails} colors={colors} /></View>;

  const types = pokemon.types.map((t) => t.type.name);
  const height = (pokemon.height / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const weight = (pokemon.weight / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={[
          styles.detailsContent,
          { paddingBottom: 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { backgroundColor: colors.soft }]}>
          <Text style={[styles.heroNumber, { color: colors.muted }]}>Nº {String(pokemon.id).padStart(3, '0')}</Text>
          <Image source={{ uri: imageFor(pokemon.id) }} style={styles.heroImage} resizeMode="contain" />
          <Text style={[styles.heroName, { color: colors.text }]}>{titleCase(pokemon.name || name)}</Text>
          <View style={styles.typeRow}>
            {types.map((type) => <View key={type} style={[styles.typePill, { backgroundColor: typeColors[type] || colors.accent }]}><Text style={styles.typeText}>{titleCase(type)}</Text></View>)}
          </View>
        </View>

        {description ? <InfoCard title="Sobre" colors={colors}><Text style={[styles.description, { color: colors.muted }]}>{description}</Text></InfoCard> : null}

        <InfoCard title="Características" colors={colors}>
          <View style={styles.statsRow}>
            <Stat label="Altura" value={`${height} m`} colors={colors} />
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <Stat label="Peso" value={`${weight} kg`} colors={colors} />
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <Stat label="Experiência base" value={pokemon.base_experience == null ? '—' : String(pokemon.base_experience)} colors={colors} />
          </View>
        </InfoCard>

        <InfoCard title="Atributos" colors={colors}>
          {pokemon.stats.map((s) => <StatBar key={s.stat.name} label={s.stat.name.replace('-', ' ')} value={s.base_stat} colors={colors} />)}
        </InfoCard>

        <InfoCard title="Habilidades" colors={colors}>
          <View style={styles.abilityList}>
            {pokemon.abilities.map((a) => (
              <View key={a.ability.name} style={[styles.abilityPill, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.abilityText, { color: colors.text }]}>{titleCase(a.ability.name.replace('-', ' '))}{a.is_hidden ? ' · Oculta' : ''}</Text>
              </View>
            ))}
          </View>
        </InfoCard>
        <Text style={[styles.sourceNote, { color: colors.muted }]}>Dados fornecidos pela PokéAPI</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoCard({ title, children, colors }) {
  return <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}><Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>{children}</View>;
}
function Stat({ label, value, colors }) {
  return <View style={styles.statBlock}><Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1}>{value}</Text><Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text></View>;
}
function StatBar({ label, value, colors }) {
  const percent = Math.min(value / 180, 1) * 100;
  return (
    <View style={styles.statLine}>
      <Text style={[styles.statName, { color: colors.muted }]}>{titleCase(label)}</Text>
      <Text style={[styles.statNumber, { color: colors.text }]}>{value}</Text>
      <View style={[styles.statTrack, { backgroundColor: colors.background }]}><View style={[styles.statFill, { width: `${percent}%`, backgroundColor: colors.accent }]} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1 },
  intro: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 },
  headline: { fontSize: 25, fontWeight: '800', letterSpacing: -0.7 },
  subheadline: { marginTop: 6, fontSize: 14 },
  themePicker: { flexDirection: 'row', padding: 3, borderRadius: 12, borderWidth: 1, marginRight: 2 },
  themeOption: { paddingHorizontal: 7, paddingVertical: 6, borderRadius: 9 },
  themeOptionText: { fontSize: 10, fontWeight: '700' },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 13, height: 48 },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  listContent: { paddingHorizontal: 16, paddingBottom: 14 },
  pokemonCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, padding: 10, marginBottom: 9 },
  pokemonImageWrap: { width: 58, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pokemonImage: { width: 54, height: 54 },
  cardText: { flex: 1, marginLeft: 13 },
  pokemonNumber: { fontSize: 11, fontWeight: '700', marginBottom: 3 },
  pokemonName: { fontSize: 16, fontWeight: '700' },
  loadMore: { borderWidth: 1, borderRadius: 13, paddingVertical: 14, alignItems: 'center', marginTop: 2, marginBottom: 12 },
  loadMoreText: { fontWeight: '700', fontSize: 14 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  stateTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  stateText: { fontSize: 14, textAlign: 'center', lineHeight: 21 },
  actionButton: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, marginTop: 6 },
  actionButtonText: { color: '#FFFFFF', fontWeight: '800' },
  detailsContent: { padding: 16, paddingBottom: 30 },
  hero: { borderRadius: 24, alignItems: 'center', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 22, marginBottom: 14 },
  heroNumber: { fontSize: 12, fontWeight: '800', alignSelf: 'flex-start' },
  heroImage: { width: 220, height: 220, marginTop: -3 },
  heroName: { fontSize: 28, fontWeight: '900', letterSpacing: -0.6, marginTop: 0 },
  typeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  typePill: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 30 },
  typeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  infoCard: { borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 14 },
  description: { fontSize: 14, lineHeight: 22 },
  statsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statBlock: { flex: 1, alignItems: 'center', paddingHorizontal: 3 },
  statValue: { fontSize: 15, fontWeight: '800' },
  statLabel: { fontSize: 10, textAlign: 'center', marginTop: 5 },
  statDivider: { width: 1, height: 32 },
  statLine: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 9 },
  statName: { width: 88, fontSize: 11, fontWeight: '600' },
  statNumber: { width: 26, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  statTrack: { flex: 1, height: 6, borderRadius: 6, overflow: 'hidden' },
  statFill: { height: '100%', borderRadius: 6 },
  abilityList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  abilityPill: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  abilityText: { fontSize: 12, fontWeight: '600' },
  sourceNote: { fontSize: 11, textAlign: 'center', marginTop: 4 },
  typeFiltersContainer: {
    height: 48,
    marginBottom: 8,
    justifyContent: 'center',
  },

  typeFiltersScroll: {
    flexGrow: 0,
  },

  typeFilters: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },

  typeFilterButton: {
    height: 36,
    minWidth: 64,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 18,
    flexShrink: 0,
  },
});

export default function App() {
  return (
    <SafeAreaProvider>
      <AppInner />
    </SafeAreaProvider>
  );
}