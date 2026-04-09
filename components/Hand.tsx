import { rankFromCard } from "@/lib/gameLogic";
import Card from "./Card";

type HandProps = {
  cards: string[];
  selectedRank: string | null;
  disabled: boolean;
  onSelectRank: (rank: string) => void;
};

export default function Hand({ cards, selectedRank, disabled, onSelectRank }: HandProps) {
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-max gap-3">
        {cards.map((card, index) => {
          const rank = rankFromCard(card);
          return (
            <Card
              key={`${card}-${index}`}
              card={card}
              interactive={!disabled}
              selected={selectedRank === rank}
              onClick={() => onSelectRank(rank)}
            />
          );
        })}
      </div>
    </div>
  );
}
