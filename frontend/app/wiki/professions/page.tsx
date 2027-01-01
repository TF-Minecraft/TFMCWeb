import Link from "next/link";
import {
  Callout,
  CommandTable,
  DataTable,
  PerkLink,
  SeeAlso,
  StationLink,
  WikiItemLink,
  WikiItemText,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import {
  allPerksCost,
  getPerk,
  maxPerkPoints,
  perkProfessions,
  perks,
  perksVerified,
  perkTopics,
  pointsText,
  totalCost,
} from "../data/perks";
import { professions, professionsCommands } from "../data/professions";
import PerkList from "./PerkList";

const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const h3 = "mt-6 font-[family-name:var(--font-fraunces)] text-lg text-[var(--tfmc-cream)]";

const totals = Object.fromEntries(perks.map((perk) => [perk.id, totalCost(perk)]));

/** "3 points" for a perk together with everything it needs first. */
function total(name: string): string {
  return pointsText(totalCost(getPerk(name)));
}

export default function ProfessionsPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title="Professions & Perks"
      width="lg"
      intro="Crafter, Forager and Herborist level up while you mine, farm and chop. Every level you gain gives you a point to spend on perks, and perks decide what you can make, grow and find."
    >
      <WikiSectionHeading id="points">Levels and points</WikiSectionHeading>
      <p className={body}>
        Open <code className={code}>/profession</code>, pick a profession and click a perk to buy it. It is yours the
        moment you click, and the game doesn&apos;t ask if you are sure.
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          You start at level 1 with no points. Each level you gain gives you 1 point, and you can only spend it on that
          profession&apos;s perks.
        </li>
        <li>
          One character can have at most {maxPerkPoints} points in perks. All of them together cost {allPerksCost}, so
          you have to choose.
        </li>
        <li>Many perks are in lines, and each perk in a line needs the one before it.</li>
        <li>
          Your characters share their profession levels. Each one uses the highest level any of them has reached and
          gets its own points to spend, so a second character can take other perks. Perks are not shared.
        </li>
      </ul>
      <h3 id="removing" className={h3}>
        Removing a perk
      </h3>
      <Callout variant="warning" title="You don't get the points back">
        If you remove a perk, the points you paid for it are gone. No item or command gives them back or resets your
        professions, so think before you click.
      </Callout>
      <p className={`mt-3 ${body}`}>
        To remove one anyway, click it in <code className={code}>/profession</code>, then run{" "}
        <code className={code}>/profession confirm</code> within 60 seconds. You can&apos;t remove a perk while you own
        another one that needs it. Removing a perk does make room under the {maxPerkPoints} point limit, but you need
        new points to fill it.
      </p>

      <WikiSectionHeading id="first-picks">What to take first</WikiSectionHeading>
      <p className={body}>Start from what you want to do. The points shown include every perk you need before it.</p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <strong>Forge weapons and armour.</strong> <PerkLink name="Iron Smith" /> ({total("Iron Smith")}) is all you
          need to start with{" "}
          <Link href="/wiki/advanced-crafting" className={link}>
            Advanced Crafting
          </Link>
          . Go on to <PerkLink name="Steel Smith" /> ({total("Steel Smith")}) when you can get steel.
        </li>
        <li>
          <strong>Get more out of mining.</strong> <PerkLink name="Lucky Miner I" /> ({total("Lucky Miner I")}) lets ore
          drop <WikiItemLink name="Ignitium" />, which you need for steel. <PerkLink name="Gemstone Miner I" /> (
          {total("Gemstone Miner I")}) starts the gemstone line.
        </li>
        <li>
          <strong>Chop trees and build.</strong> <PerkLink name="Tree Gatherer I" /> ({total("Tree Gatherer I")}) finds
          Wood Cores, and <PerkLink name="Tree Crafter" /> ({total("Tree Crafter")}) turns them into stacks of logs at
          the <StationLink name="Forester Station" />. They work best together.
        </li>
        <li>
          <strong>Grow food.</strong> <PerkLink name="Vegetable Enjoyer" />, <PerkLink name="Fruit Connoisseur" /> and{" "}
          <PerkLink name="Spice Lover" /> cost {total("Spice Lover")} each. Look up the{" "}
          <Link href="/wiki/farming#custom-crops" className={link}>
            custom crops
          </Link>{" "}
          each one unlocks and take only the one you want to cook with.
        </li>
        <li>
          <strong>Breed animals.</strong> Most animals need the whole line up to <PerkLink name="Breeder IV" />,{" "}
          {total("Breeder IV")} in all. The first three only let you make spawn eggs, so don&apos;t start unless you
          want to finish it. You can{" "}
          <Link href="/wiki/animal-husbandry" className={link}>
            keep animals
          </Link>{" "}
          without any perk.
        </li>
        <li>
          <strong>Heal people.</strong> <PerkLink name="Physician" /> ({total("Physician")}) is the only perk a doctor
          needs.
        </li>
        <li>
          <strong>Brew potions.</strong> <PerkLink name="Potion Brewer I" /> takes {total("Potion Brewer I")}, because
          it needs <PerkLink name="Transmutation I" />.
        </li>
        <li>
          <strong>Build vehicles.</strong> <PerkLink name="Engineer I" /> ({total("Engineer I")}) covers land vehicles.
          Ships take {total("Engineer II")}, planes and airships {total("Engineer III")}. The{" "}
          <Link href="/wiki/vehicles#construction" className={link}>
            first few vehicles
          </Link>{" "}
          need no perk at all.
        </li>
        <li>
          <strong>Make jewellery or furniture.</strong> <PerkLink name="Goldsmith" /> ({total("Goldsmith")}) and{" "}
          <PerkLink name="Artisan" /> ({total("Artisan")}) need nothing else first.
        </li>
      </ul>
      <h3 className={h3}>Which perks can wait</h3>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Perks that let you make a tool are only for making it. Anyone can use a Steel Pickaxe, so you can buy one from
          another player and keep your points.
        </li>
        <li>
          Perks that add drops, such as Gemstone Miner or Tree Gatherer, only work on what you mine, chop or harvest
          yourself. Nobody else can do that part for you.
        </li>
        <li>
          Perks marked <strong>No use yet</strong> are for mythril, which comes in a later act.
        </li>
      </ul>

      <WikiSectionHeading id="perks">All perks</WikiSectionHeading>
      <p className={body}>Search for a perk, or for something you want to make to see which perk it needs.</p>
      <PerkList professions={perkProfessions} topics={perkTopics} verified={perksVerified} totals={totals} />

      <WikiSectionHeading id="exp">How to level up</WikiSectionHeading>
      <div className="mt-4">
        <DataTable
          columns={[{ header: "Profession" }, { header: "How to level it" }]}
          rows={professions.map((p) => [p.displayName, <WikiItemText key={p.id} text={p.howItLevels} />])}
        />
      </div>
      <h3 className={h3}>What gives profession EXP</h3>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {professions.map((p) => (
          <section
            key={p.id}
            id={`profession-${p.id}`}
            className="rounded-md border border-[color-mix(in_srgb,var(--tfmc-cream)_12%,transparent)] bg-[color-mix(in_srgb,var(--tfmc-forest-deep)_55%,transparent)] p-4"
          >
            <h4 className="font-[family-name:var(--font-fraunces)] text-lg text-[var(--tfmc-cream)]">
              {p.displayName}
            </h4>
            {p.activities.map((group) => (
              <div key={group.label} className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--tfmc-stone)]">{group.label}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <li
                      key={item}
                      className="rounded border border-[color-mix(in_srgb,var(--tfmc-accent)_30%,transparent)] px-2 py-0.5 text-xs text-[var(--tfmc-mist)]"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={professionsCommands.commands} />
      <SeeAlso hrefs={["/wiki/classes", "/wiki/mining", "/wiki/woodcutting", "/wiki/farming", "/wiki/stations"]} />
    </WikiPage>
  );
}
