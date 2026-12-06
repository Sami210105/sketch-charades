import { Button } from "@/components/Button";
import { CanvasTools } from "@/components/CanvasTools";
import SketchCanvas from "@/components/SketchCanvas";
import { Tab } from "@/components/Tab";
import { Stroke, useRoom } from "@/game/room";
import { Redirect } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function GameScreen() {
  const { room, error, offset, act } = useRoom();
  const [color, setColor] = useState("#000000");
  const [guess, setGuess] = useState("");
  const [now, setNow] = useState(Date.now);
  const [pendingStrokes, setPendingStrokes] = useState<{ turn: number; stroke: Stroke }[]>([]);
  const queue = useRef(Promise.resolve());
  const guessPending = useRef(false);
  const turn = room?.turn;
  const deadline = room?.deadline;

  useEffect(() => {
    if (!deadline) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, [deadline]);

  useEffect(() => { setGuess(""); }, [turn]);

  if (!room) return <Redirect href="/" />;
  if (room.phase === "lobby") return <Redirect href="/lobby" />;
  if (room.phase === "finished") return <Redirect href="/score-screen" />;

  const drawer = room.players.find((player) => player.id === room.drawerId);
  const isDrawer = room.playerId === room.drawerId;
  const isHost = room.playerId === room.hostId;
  const drawing = room.phase === "drawing";
  const remaining = deadline ? Math.max(0, Math.ceil((deadline - now - offset) / 1000)) : 0;
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  const round = Math.floor(room.turn / room.players.length) + 1;
  const winner = room.players.find((player) => player.id === room.winner);
  const currentTurn = room.turn;

  function append(stroke: Stroke) {
    const item = { turn: currentTurn, stroke };
    setPendingStrokes((current) => [...current, item]);
    queue.current = queue.current.then(async () => {
      await act({ action: "stroke", stroke, turn: currentTurn });
      setPendingStrokes((current) => current.filter((entry) => entry !== item));
    });
  }

  function edit(action: "undo" | "clear") {
    queue.current = queue.current.then(async () => { await act({ action, turn: currentTurn }); });
  }

  async function submitGuess() {
    if (guessPending.current || !guess.trim()) return;
    const submitted = guess;
    guessPending.current = true;
    try {
      if (await act({ action: "guess", guess: submitted, turn: currentTurn })) {
        setGuess((value) => value === submitted ? "" : value);
      }
    } finally {
      guessPending.current = false;
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F0F]">
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow items-center gap-3 px-4 py-3">
        <View className="w-full max-w-xl flex-row justify-between items-center">
          <View className="flex-1 pr-2">
            <Text className="text-[#d59457] text-xl font-bold">Round {round} of {room.settings.rounds}</Text>
            <Text className="text-[#f9edbe]">{drawer?.nickname} draws · {room.settings.domain}</Text>
          </View>
          {drawing && <Text accessibilityLabel={`${remaining} seconds left`} className="text-white font-bold text-xl">{clock}</Text>}
        </View>
        {drawing && isDrawer && <Text className="text-white text-center text-lg">Draw: {room.prompt}</Text>}
        {!drawing && (
          <View className="items-center">
            <Text className="text-[#d59457] font-bold text-xl">{room.prompt}</Text>
            <Text accessibilityLiveRegion="polite" className="text-white">
              {winner ? `${winner.nickname} guessed it! +${room.rewards?.guesser ?? 0} guesser · +${room.rewards?.drawer ?? 0} drawer` : "Time’s up."}
            </Text>
          </View>
        )}
        <SketchCanvas key={currentTurn} strokes={[
          ...room.strokes, ...pendingStrokes.filter((item) => item.turn === currentTurn).map((item) => item.stroke),
        ]} color={color} enabled={drawing && isDrawer && remaining > 0} onStroke={append} />
        {drawing && room.closeGuess && <Text className="text-[#f9edbe] text-center">{room.closeGuess}</Text>}
        {!!error && <Text accessibilityLiveRegion="polite" className="text-red-300 text-center">{error}</Text>}
        {drawing && isDrawer && (
          <>
            <CanvasTools color={color} onChange={setColor} />
            <View className="flex-row gap-5">
              {(["undo", "clear"] as const).map((action) => (
                <Text key={action} accessibilityRole="button" onPress={() => edit(action)}
                  className="text-[#f9edbe] px-4 py-2 rounded-lg border border-[#664e39]">
                  {action === "undo" ? "Undo" : "Clear"}
                </Text>
              ))}
            </View>
          </>
        )}
        {drawing && !isDrawer && (
          <View className="w-full max-w-xl items-center">
            <TextInput accessibilityLabel="Your guess" value={guess} onChangeText={setGuess}
              onSubmitEditing={submitGuess} maxLength={80} placeholder="Guess the movie title"
              placeholderTextColor="#695443" className="w-full bg-[#f9edbe] rounded-lg px-3 py-3 text-base" />
            <Button title="Submit Guess" color="#d59457" onPress={submitGuess} disabled={!guess.trim() || !remaining} />
          </View>
        )}
        {drawing && room.guesses.length > 0 && (
          <Text className="text-white text-center" accessibilityLiveRegion="polite">
            {room.guesses.slice(-3).map(({ playerId, text }, index) =>
              `${index ? "\n" : ""}${room.players.find((player) => player.id === playerId)?.nickname}: ${text}`)}
          </Text>
        )}
        {!drawing && (isHost
          ? <Button title={room.turn + 1 === room.totalTurns ? "Finish Match" : "Next Turn"}
              color="#d59457" onPress={() => { void act({ action: "next", turn: currentTurn }); }} />
          : <Text className="text-[#f9edbe] text-center">Waiting for the host to continue.</Text>)}
      </ScrollView>
      <View className="flex-row justify-around border-t border-[#44372b]">
        <Tab icon="home-outline" label="Home" route="/" />
        <Tab icon="pencil-outline" label="Sketch" route="/game-screen" />
        <Tab icon="trophy-outline" label="Scores" route="/score-screen" />
      </View>
    </SafeAreaView>
  );
}
