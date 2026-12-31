import Link from "next/link";
import {
  Callout,
  CommandTable,
  DataTable,
  PerkLink,
  PerkTable,
  RankName,
  SeeAlso,
  StationLink,
  StatGrid,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { vehicleAmmunition, vehicleCommands, vehicles, vehicleWeapons } from "../data/vehicles";
import VehicleGallery from "./VehicleGallery";
import CraftingGrid from "@/app/components/wiki/CraftingGrid";
import { getPerk, perkPoints, pointsText, totalCost } from "../data/perks";
import { constructionStations } from "../data/vehicle-construction";

const link = "text-[var(--tfmc-accent)] underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const code = "text-[var(--tfmc-accent)]";
const subheading = "mt-6 text-sm font-semibold uppercase tracking-wide text-[var(--tfmc-mist)]";
const ammoName = (name: string) => {
  if (name.includes("cannonball") && name.includes("clusterbomb")) {
    return (
      <>
        <WikiItemLink name="Cannonball" /> (+ <WikiItemLink name="Clusterbomb" /> on some)
      </>
    );
  }
  const display = name
    .replaceAll("flak_bullet", "Flak Shells")
    .replaceAll("bullet", "Bullet Box")
    .replaceAll("cannonball", "Cannonball")
    .replaceAll("clusterbomb", "Clusterbomb");
  return <WikiItemLink name={display} />;
};

const ammunitionName = (name: string) => {
  const display = name === "Bullets" ? "Bullet Box" : name;
  const canonical = name === "Small Bomb (rack)" ? "Small Bomb Rack" : display;
  return <WikiItemLink name={canonical}>{display}</WikiItemLink>;
};

export default function VehiclesPage() {
  return (
    <WikiPage
      lastModified="2026-12-31"
      title="Vehicles & Construction"
      width="lg"
      intro="Build a vehicle to travel and carry cargo by land, sea or air. Choose one below for its materials, build time, fuel and 3D preview."
    >
      <StatGrid
        stats={[
          { label: "Vehicles", value: vehicles.length },
          { label: "Construction", value: "5 minutes to 3 days" },
          { label: "Armed aircraft unlock", value: `${pointsText(totalCost(getPerk("Engineer III")))} in Crafter` },
        ]}
      />
      <WikiSectionHeading id="catalogue">Choose a vehicle</WikiSectionHeading>
      <VehicleGallery vehicles={vehicles} />

      <WikiSectionHeading id="construction">Build your first vehicle</WikiSectionHeading>
      <Callout title="A cargo cart to start with">
        The{" "}
        <Link href="/wiki/vehicles/wooden-cart" className={link}>
          Wooden Cart
        </Link>{" "}
        costs 16 Oak Logs, 8 Iron Ingots and 8 Sticks. It takes 5 minutes to build and has 54 cargo slots.
      </Callout>
      <ol className={`mt-3 list-decimal space-y-3 pl-5 ${body}`}>
        <li>
          Open <code className={code}>/profession</code> and buy the Engineer perk your vehicle needs in the{" "}
          <Link href="/wiki/professions" className={link}>
            Crafter profession
          </Link>
          . Skip this step for the 5 civilian vehicles, which need no perk. They are the Wooden Cart, Small Car, Scout,
          Windrider and Karve.
          <PerkTable names={["Engineer I", "Engineer II", "Engineer III"]} />
        </li>
        <li>
          Craft and place a station with one of the recipes below. A <StationLink name="Dockyard" /> builds ships, under
          the categories Wooden Ships and Iron Ships. An <StationLink name="Engineering Table" /> builds everything
          else, under Cars, Carts, Train, Fixed Guns, Planes and Airships.
        </li>
        <li>
          Right-click the station, pick a category and then a blueprint your perk unlocks. You need the blueprint&apos;s
          materials in your inventory.
        </li>
        <li>
          Stand where you want the vehicle, within 12 blocks of the station, and left-click within 30 seconds of
          choosing the blueprint. The materials are taken from your inventory when the build starts.
        </li>
        <li>
          Wait for the build to finish. Right-click the station to see its progress. The vehicle appears in the world,
          not in your inventory, once a player is within 96 blocks.
        </li>
      </ol>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {constructionStations.map((recipe) => (
          <CraftingGrid key={recipe.key} recipe={recipe} />
        ))}
      </div>
      <p className={`mt-3 ${body}`}>
        If you started the build, you can cancel it from the station&apos;s menu. The materials come back to your
        inventory and any that don&apos;t fit drop at your feet.
      </p>
      <Callout variant="warning">
        Breaking the station during a build cancels it and drops the materials at the station. Collect them before they
        disappear.
      </Callout>
      <p className={`mt-3 ${body}`}>
        A build stops counting down while your faction or mercenary company is in a{" "}
        <Link href="/wiki/war#buildup" className={link}>
          war buildup
        </Link>
        , and the station shows why. Civilian vehicles and train parts keep building.
      </p>

      <WikiSectionHeading id="operation">Enter, drive, refuel and tow</WikiSectionHeading>
      <p className={body}>
        Right-click a vehicle and choose a seat. Only the captain steers. While aboard, sneak to open the seat menu
        again.
      </p>
      <p className={`mt-3 ${body}`}>
        Run <code className={code}>/vf keybinds</code> in your seat to see the keys for what the vehicle is doing right
        now. W and S usually set the throttle and A and D steer. Some vehicles differ:
      </p>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>Carts: W and S move forwards and backwards.</li>
        <li>
          Planes: hold sneak and press W or S for the throttle, A or D to turn. In flight, W and S on their own tilt the
          nose and A and D roll. At low throttle a plane loses height.
        </li>
        <li>Airships: Space goes up and sneak goes down.</li>
        <li>
          Trains run on track you lay yourself. How to build and drive one is on{" "}
          <Link href="/wiki/trains" className={link}>
            Trains
          </Link>
          .
        </li>
      </ul>

      <h3 className={subheading}>Seats in planes and airships</h3>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>Sneak and left-click to open the seat menu, because sneak on its own is a flying key.</li>
        <li>To leave in flight, click Dismount twice within 2 seconds.</li>
        <li>If the captain of an airship disconnects in flight, it stops and hovers.</li>
        <li>
          If you lose your connection in flight, or the server restarts, you get your seat back when you return. After 5
          minutes away, that only works if the aircraft is still near where you left.
        </li>
        <li>
          If someone has taken your seat, your first fall does no damage. If the aircraft was destroyed, you get
          neither.
        </li>
      </ul>

      <h3 className={subheading}>The side panel</h3>
      <p className={`mt-2 ${body}`}>
        While you are aboard, the panel at the side of your screen shows the vehicle&apos;s name and type, and the
        condition of each part in %. It marks a part that is on fire. Use it to see what needs{" "}
        <Link href="#repair" className={link}>
          repair
        </Link>
        . It also shows the engine&apos;s throttle and fuel, the pumps&apos; power and, on a flooding ship, SINKING with
        a %. In a weapon seat it shows the weapon and the ammunition loaded.
      </p>

      <h3 className={subheading}>Fuel</h3>
      <p className={`mt-2 ${body}`}>
        Hold the fuel listed on the vehicle&apos;s page and right-click the vehicle once per item. Each Coal Block or{" "}
        <WikiItemLink name="Arcane Fuel" /> adds 100 fuel. Coal Blocks can go in while the engine runs, but stop an
        Arcane Fuel engine first. Planes and airships refuel on the ground only, except the Behemoth, which also refuels
        and reloads in flight. An empty tank stops the engine, even in the air.
      </p>
      <Callout title="Going slowly doesn't save fuel">
        A running engine burns fuel at the same rate at any throttle, forwards or backwards. At zero throttle it burns
        none, so bring the throttle to zero while you wait.
      </Callout>

      <h3 className={subheading}>Cargo</h3>
      <p className={`mt-2 ${body}`}>
        To open a hold, sit in the seat that belongs to it and right-click. Each vehicle&apos;s page lists the
        hold&apos;s seat and how many slots it has.
      </p>

      <h3 className={subheading}>Towing</h3>
      <p className={`mt-2 ${body}`}>
        Field Artillery is the only vehicle that can be towed. Sneak and right-click it, then sneak and right-click a
        Horse Cart or Wooden Cart to hitch it. Keep the artillery within 4 blocks of the cart&apos;s hitch. Sneak and
        right-click the cart again to unhitch.
      </p>

      <WikiSectionHeading id="horses">Hitch horses to a cart</WikiSectionHeading>
      <p className={body}>
        Lead a horse, donkey or mule to the cart. While it is on your lead, right-click the cart to hitch it. Each cart
        has 2 harness spots, and each animal adds speed. Right-click the cart with a Lead to unhitch.
      </p>
      <p className={`mt-3 ${body}`}>
        Carts and the Small Car get stuck in water 2 or more blocks deep. Water 1 block deep is fine.
      </p>

      <WikiSectionHeading id="ownership">Ownership and passengers</WikiSectionHeading>
      <p className={body}>
        Every vehicle has a whitelist, a list of the characters allowed aboard. The owner can also switch on whole
        groups, such as their guild, and hand out tickets for the passenger seats.
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Whitelist" }, { header: "Tickets" }, { header: "Who can board" }]}
        rows={[
          ["On", "Off", "The owner, characters on the list and members of the switched-on groups, in any seat."],
          ["On", "On", "The same, and anyone with a ticket for that vehicle in a passenger seat."],
          [
            "Off",
            "On",
            "Passenger seats need a ticket, unless you are the owner, on the list or in a switched-on group. The other seats, the captain's included, are open to anyone.",
          ],
          ["Off", "Off", "Anyone, in any seat."],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        A vehicle you build starts with the whitelist on. One you claim, are given, take out of the faction or inherit
        starts with it off, the list emptied and the groups switched off.
      </p>
      <p className={`mt-3 ${body}`}>
        Towing, coupling train cars and painting follow the whitelist too. With it off, anyone can do them. With it on,
        only the owner, characters on the list and members of the switched-on groups can. A ticket isn&apos;t enough.
      </p>
      <p className={`mt-3 ${body}`}>
        A{" "}
        <Link href="/wiki/faction-vehicles#boarding" className={link}>
          faction vehicle
        </Link>{" "}
        belongs to the faction leader, and an{" "}
        <Link href="/wiki/faction-vehicles#upkeep-only" className={link}>
          upkeep-only
        </Link>{" "}
        vehicle has its upkeep paid by a faction or guild. Both have some rules of their own.
      </p>

      <h3 className={subheading}>Ownership Settings</h3>
      <p className={`mt-2 ${body}`}>The owner opens Ownership Settings from the seat menu.</p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Setting" }, { header: "What it does" }]}
        rows={[
          ["Whitelisting", "Switches the whitelist on or off."],
          [
            "Add to Whitelist",
            "Pick a player who is aboard or within 16 blocks, or type a character's name in chat. The list holds characters, not accounts.",
          ],
          ["View Whitelist", "Shows the list. Click a name to remove it."],
          [
            "Tickets",
            "Switches tickets on or off. While they are on, hold Paper and right-click your vehicle to make a ticket. 1 Paper makes 1 ticket.",
          ],
          [
            "Faction, Guild, Allies, Vassals",
            "Each switch lets that whole group board. Vassals are your faction's subjects.",
          ],
          ["Remove Ownership", "Releases the vehicle. The next player to right-click it claims it."],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        A ticket never expires and you can&apos;t take it back. If you switch Tickets off, the old tickets work again
        when you switch it back on. On a{" "}
        <Link href="/wiki/trains#coupling" className={link}>
          coupled train
        </Link>
        , only the Locomotive&apos;s tickets count. On the Wooden Cart, the storage is opened from a passenger seat, so
        anyone with a ticket can open it.
      </p>
      <p className={`mt-3 ${body}`}>
        To throw a passenger out, the owner clicks their seat in the seat menu. Occupied seats are yellow. That
        passenger can&apos;t get back in for 60 seconds.
      </p>

      <h3 className={subheading}>Claiming and handing over</h3>
      <p className={`mt-2 ${body}`}>
        Right-clicking a vehicle that nobody owns makes it yours, and chat tells you so. That goes for fixed guns too.
        From then on you pay its upkeep. If you don&apos;t want it, use Remove Ownership or delete it.
      </p>
      <p className={`mt-3 ${body}`}>
        To hand your own vehicle to another player, run{" "}
        <code className={code}>/faction vehicle handover &lt;player&gt;</code> and right-click the vehicle within 60
        seconds. The player must be online and accept with <code className={code}>/faction accept</code> within 60
        seconds. You can&apos;t do this while your faction is in a{" "}
        <Link href="/wiki/war#in-battle" className={link}>
          campaign battle
        </Link>
        .
      </p>
      <p className={`mt-3 ${body}`}>
        Either way, the new owner needs room under their{" "}
        <Link href="#limits" className={link}>
          personal limits
        </Link>
        , and a faction may charge a fee.
      </p>

      <h3 className={subheading}>Finding and deleting</h3>
      <p className={`mt-2 ${body}`}>
        <code className={code}>/vf findvehicles</code> lists your vehicles and where they are. A vehicle with no player
        within 160 blocks is put into storage, not destroyed. The list shows it as &quot;location unknown
        (stored)&quot;, and it comes back when a player comes near. A train on a{" "}
        <Link href="/wiki/trains#routes" className={link}>
          recorded route
        </Link>{" "}
        keeps running instead.
      </p>
      <p className={`mt-3 ${body}`}>
        The same list has a Delete button next to each of your personal vehicles. It works from anywhere, and you have
        30 seconds to confirm. The vehicle is gone for good, with its fuel and ammunition. First empty its storage, get
        everyone out, uncouple or unhitch it and take out any route tape.
      </p>
      <p className={`mt-3 ${body}`}>
        Only a civilian vehicle built since 21 December 2026 gives its building materials back. They go to its owner,
        and you see them before you confirm. If they don&apos;t fit in your inventory, make room and run the command
        again. You can&apos;t delete one of these within 30 seconds of it taking damage, while it burns or while your
        faction is in a campaign battle.
      </p>

      <WikiSectionHeading id="limits">Personal limits and upkeep</WikiSectionHeading>
      <ul className={`list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Each character has 3 places for civilian vehicles (the Wooden Cart, Small Car, Windrider, Scout and Karve).
          Mix them as you like, and own several of the same one if you want.
        </li>
        <li>
          Of everything else, you can own 3 personal vehicles per account, counted across all its characters. They must
          all be different, except that you can own up to 3 Horse Carts.
        </li>
        <li>
          Train parts have{" "}
          <Link href="/wiki/trains#building" className={link}>
            their own limit
          </Link>
          , and{" "}
          <Link href="/wiki/faction-vehicles" className={link}>
            faction and upkeep-only vehicles
          </Link>{" "}
          don&apos;t count.
        </li>
        <li>
          The station refuses a build that would put you over a limit. The same limits apply when you claim a vehicle,
          take one out of the faction or are given one.
        </li>
      </ul>

      <h3 className={subheading}>Daily upkeep</h3>
      <p className={`mt-2 ${body}`}>
        Most vehicles cost daily upkeep, taken from the owner&apos;s{" "}
        <Link href="/wiki/economy#accounts" className={link}>
          personal bank
        </Link>{" "}
        when the new day starts. Bigger and armed vehicles cost more, and each vehicle&apos;s page lists its upkeep. If
        your bank is short, you get a warning before the charge with each vehicle and what it costs a day. After an
        owner dies, no upkeep is charged while their{" "}
        <Link href="/wiki/injury-and-death#wills" className={link}>
          estate
        </Link>{" "}
        is pending.
      </p>

      <h3 className={subheading}>Unpaid upkeep</h3>
      <p className={`mt-2 ${body}`}>
        Each hour that upkeep stays unpaid, every part of the vehicle loses more of its condition. Parts never wear away
        completely, but the vehicle can&apos;t be repaired until the upkeep is paid. A floating ship never sinks from
        this and a balloon never loses lift.
      </p>
      <p className={`mt-3 ${body}`}>
        Paying 1 day clears it, however long it was unpaid. Run{" "}
        <code className={code}>/faction vehicle maintenance pay bank</code>, then right-click the vehicle. Anyone can do
        this for any unpaid vehicle, and it comes from their own bank. A faction leader can leave out{" "}
        <code className={code}>bank</code> to pay from their pouch.
      </p>

      <h3 className={subheading}>Faction tax and fees</h3>
      <p className={`mt-2 ${body}`}>
        A faction can put a vehicle tax on its members&apos; personal vehicles, charged with the upkeep. It can also set
        a transfer fee. You pay that when you hand your vehicle over, or when you claim a vehicle someone else last
        owned. You see the price first and right-click the vehicle again to agree.
      </p>

      <WikiSectionHeading id="repair">Repair and repaint</WikiSectionHeading>
      <p className={body}>
        Vehicles are repaired with Vehicle Repair, the wrench you make at an <StationLink name="Engineer Station" />.
        Hold it and right-click a vehicle that is stopped and not flying. A ship sitting still on the water counts.
        Aboard, repair from a mechanic seat instead. In the menu, the Repair Tool fixes parts and the Water Bucket puts
        out fires. Keep the menu open and stay near the vehicle until the repair finishes.
      </p>
      <p className={`mt-3 ${body}`}>
        Keep a ship&apos;s pumps repaired to hold back flooding. Repair engines and wings to get performance back. A
        damaged engine limits your throttle and can fail to start. A badly damaged balloon loses lift.
      </p>
      <p className={`mt-3 ${body}`}>
        Hold <WikiItemLink name="Vehicle Paint" /> and right-click a vehicle to open Select Skin. The paint is not used
        up. To rename a vehicle, right-click it with a Name Tag and type the name in chat, or type cancel to keep the
        old one.
      </p>
      <DataTable
        className="mt-4"
        columns={[
          {
            header: (
              <>
                <StationLink name="Engineer Station" /> tool
              </>
            ),
          },
          { header: "Materials" },
          { header: "Time" },
          { header: "Requirement" },
        ]}
        rows={[
          ["Vehicle Repair", "4 Iron Ingots", "5 seconds", "Vehicle Mechanic perk"],
          [
            <WikiItemLink key="paint" name="Vehicle Paint" />,
            <>
              1 <WikiItemLink name="Common Item Skin Scroll" />
            </>,
            "5 seconds",
            <>
              Vehicle Mechanic and <RankName rank="Gilded" /> rank or higher
            </>,
          ],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        <PerkLink name="Vehicle Mechanic" /> is a Crafter perk. It costs {perkPoints("Vehicle Mechanic")}.
      </p>

      <WikiSectionHeading id="skins">Preview skins</WikiSectionHeading>
      <p className={body}>
        <Link href="#catalogue" className={link}>
          Choose a vehicle
        </Link>{" "}
        at the top of this page, then select one of its available skins beside the preview. In game, use{" "}
        <WikiItemLink name="Vehicle Paint" /> to choose from the skins available to you.
      </p>
      <p className={`mt-3 ${body}`}>
        With <RankName rank="Gilded" /> rank or higher you can upload a vehicle skin of your own on the website (see{" "}
        <Link href="/wiki/armour-shop#custom-skins" className={link}>
          Your own skins
        </Link>
        ). Only you can pick it from the paint.
      </p>

      <WikiSectionHeading id="weapons">Mounted weapons and ammunition</WikiSectionHeading>
      <p className={body}>
        Sit in the weapon&apos;s seat. Hold its ammunition and right-click to reload, then press Space to fire.
      </p>
      <p className={`mt-3 ${body}`}>
        The Mounted Rifle aims where you look. The front rifles on the Monoplane and Biplane fire straight ahead. On
        every other gun, W and S tilt the gun and A and D turn it. Which of W and S tilts it up depends on the gun, so
        check <code className={code}>/vf keybinds</code> from the seat.
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Weapon" }, { header: "Ammunition" }, { header: "Aiming" }]}
        rows={vehicleWeapons.map((row) => [row[1], ammoName(row[2]), row[3]])}
      />
      <DataTable
        className="mt-4"
        columns={[{ header: "Ammunition" }, { header: "Rounds per item" }]}
        rows={vehicleAmmunition.map((row) => [ammunitionName(row[0]), row[3]])}
      />
      <p className={`mt-3 ${body}`}>
        Ammunition for mounted weapons is made at the <StationLink name="Engineer Station" />.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>A weapon only reloads when it is empty.</li>
        <li>
          Each barrel takes 1 ammunition item, so the Biplane&apos;s 2-barrel front rifles need 2 Bullet Boxes for 200
          rounds. A <WikiItemLink name="Small Bomb Rack" /> holds 8 bombs per load.
        </li>
        <li>
          Bomb bays and the Monoplane&apos;s and Biplane&apos;s front rifles reload on the ground only. Other mounted
          guns can reload in flight.
        </li>
      </ul>
      <Callout variant="warning">
        <WikiItemLink name="Cannonball">Cannonballs</WikiItemLink> and bombs can damage terrain. Cannonballs can also
        start fires and apply Poison.
      </Callout>

      <WikiSectionHeading id="destruction">Losing a vehicle</WikiSectionHeading>
      <p className={body}>
        A vehicle is destroyed when its hull reaches 0 HP, a fire burns it out or a ship reaches 100% flooding. Planes
        and airships can explode when they hit a block at speed or land badly. A locomotive that runs into another train
        at speed explodes, along with what it hits. At low speed the moving train just stops.
      </p>
      <p className={`mt-3 ${body}`}>
        The cargo drops on the ground. A destroyed vehicle is gone for good and no longer counts towards your personal
        limits.
      </p>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={vehicleCommands.commands} />
      <SeeAlso hrefs={["/wiki/trains", "/wiki/faction-vehicles", "/wiki/materials", "/wiki/stations"]} />
    </WikiPage>
  );
}
