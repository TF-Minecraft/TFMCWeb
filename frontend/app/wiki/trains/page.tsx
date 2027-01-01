import Link from "next/link";
import {
  DataTable,
  PerkLink,
  SeeAlso,
  StationLink,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { vehicleTrackItems } from "../data/vehicles";

const link = "text-[var(--tfmc-accent)] underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const subheading = "mt-6 text-sm font-semibold uppercase tracking-wide text-[var(--tfmc-mist)]";

const partLink = (slug: string, name: string) => (
  <Link key={slug} href={`/wiki/vehicles/${slug}`} className={link}>
    {name}
  </Link>
);

export default function TrainsPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title="Trains"
      intro="Carry people and cargo along track you lay yourself. Once you teach a train its route, it can drive without you."
    >
      <WikiSectionHeading id="building">Build a train</WikiSectionHeading>
      <ol className={`list-decimal space-y-2 pl-5 ${body}`}>
        <li>
          <Link href="#tracks" className={link}>
            Lay the track
          </Link>
          . Train parts can only be built on it.
        </li>
        <li>
          Build the parts at an <StationLink name="Engineering Table" />, under the category Train. You build them{" "}
          <Link href="/wiki/vehicles#construction" className={link}>
            like any other vehicle
          </Link>
          .
        </li>
        <li>
          <Link href="#coupling" className={link}>
            Couple the parts
          </Link>{" "}
          to join them into one train.
        </li>
      </ol>
      <DataTable
        className="mt-4"
        columns={[{ header: "Part" }, { header: "What it does" }, { header: "Limit", align: "right" }]}
        rows={[
          [
            partLink("simple-locomotive", "Simple Locomotive"),
            "Pulls the train. It is the only part that burns fuel. The tank holds 900, and each Coal Block adds 100.",
            "1",
          ],
          [partLink("coal-car", "Coal Car"), "Feeds Coal Blocks to the Locomotive.", "3"],
          [partLink("passenger-car", "Passenger Car"), "Has seats for passengers.", "3"],
          [partLink("flat-car", "Flat Car"), "Carries cargo in a 54-slot hold. It has no seats.", "3"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Every part needs the <PerkLink name="Engineer I" /> perk and takes 4 hours to build. You can build them during a
        war buildup too. The limits are per account and separate from your{" "}
        <Link href="/wiki/vehicles#limits" className={link}>
          personal vehicle limit
        </Link>
        .
      </p>
      <p className={`mt-3 ${body}`}>
        A train can go in the{" "}
        <Link href="/wiki/faction-vehicles#faction-vehicles" className={link}>
          faction pool
        </Link>
        , but it can&apos;t be berthed (parked at one of the faction&apos;s installations).
      </p>

      <WikiSectionHeading id="tracks">Train tracks</WikiSectionHeading>
      <p className={body}>
        Craft <WikiItemLink name="Train Track" /> 64 at a time at the <StationLink name="Block Station" />, and the
        tools below at the <StationLink name="Engineer Station" />. Leave room for wide bends and gentle slopes. Track
        turns up to 35 degrees and slopes up to 10.
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Track item" }, { header: "Use" }]}
        rows={vehicleTrackItems.map((row) => [<WikiItemLink key={row[0]} name={row[0]} />, row[2]])}
      />
      <p className={`mt-3 ${body}`}>
        When you drive up to a junction, A and D pick the branch. You can&apos;t place blocks, water or lava right next
        to a railway.
      </p>
      <p className={`mt-3 ${body}`}>
        Broken rails glow red, and trains stop there until someone repairs them. Sneak and right-click the broken piece
        with the Train Track Layer. Each piece takes 1 Train Track.
      </p>

      <WikiSectionHeading id="coupling">Couple the cars</WikiSectionHeading>
      <p className={body}>
        To couple a car to a train, sneak and right-click the car you want to attach, then sneak and right-click the
        Simple Locomotive or the last coupled car. Who may do this depends on each car&apos;s{" "}
        <Link href="/wiki/vehicles#ownership" className={link}>
          whitelist
        </Link>
        . Once coupled, each car keeps its own whitelist, the Locomotive&apos;s tickets count for the whole train, and
        the car stays attached to that train (there is no uncouple action).
      </p>
      <p className={`mt-3 ${body}`}>
        Couple a Coal Car behind the Simple Locomotive and fill its Coal Bunker with Coal Blocks. It then feeds the
        engine along the way.
      </p>

      <WikiSectionHeading id="driving">Drive a train</WikiSectionHeading>
      <p className={body}>
        Right-click the Simple Locomotive to board the driver&apos;s seat, then use{" "}
        <code className="text-[var(--tfmc-accent)]">/vf keybinds</code> to check your controls at any time:
      </p>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <strong>W</strong> speeds up and <strong>S</strong> slows down or reverses.
        </li>
        <li>
          Pushing <strong>W</strong> above 100% throttle activates <strong>overdrive</strong>, which burns more fuel.
          The panel at the side of your screen shows when overdrive is ready, active or cooling down.
        </li>
        <li>
          <strong>A</strong> and <strong>D</strong> pick the left or right branch when approaching a junction.
        </li>
        <li>
          <strong>Sneak</strong> opens the seat menu to dismount or change settings.
        </li>
      </ul>

      <WikiSectionHeading id="routes">Teach a train a route</WikiSectionHeading>
      <p className={body}>
        The Simple Locomotive&apos;s owner can teach it a route on any track. A route is one lap of a loop, or a run out
        along a line and back. It is saved on a tape. Only the owner can record a route, load a tape or take it out.
      </p>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>Stop the train where the route should start.</li>
        <li>
          Right-click the Locomotive with a <WikiItemLink name="Train Track Recorder" /> to start recording. This erases
          any tape already on that Recorder. A message tells you to drive one lap or out and back.
        </li>
        <li>
          Switch to another item before you board. Right-clicking the Locomotive with the Recorder again cancels the
          recording. Once aboard, hold the Recorder again if you want the finished tape on it.
        </li>
        <li>Drive the route. Stop for 2 seconds or more wherever the train should stop.</li>
        <li>
          On a loop, the recording ends after one lap. On a line, drive to the far end, stop, reverse back to where you
          started, then set off again the way you first went. The recording ends there.
        </li>
      </ol>
      <p className={`mt-3 ${body}`}>
        An out-and-back route must run at least 32 blocks and end within 2 blocks of where it started.
      </p>

      <h3 className={subheading}>The tape</h3>
      <p className={`mt-2 ${body}`}>
        When the recording ends, the tape goes onto the Recorder if you are holding it. If you aren&apos;t, it goes
        straight into the Locomotive and replaces any tape loaded there.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Loading a tape:</strong> take out any tape already loaded. Then sneak and right-click the Locomotive
        with the recorded Recorder, which goes into the Locomotive. A tape only fits the track it was recorded on. If
        you see &quot;That tape does not match this track&quot;, record the route again.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Taking it out:</strong> sneak and right-click the Locomotive with an empty hand. The tape comes back to
        you on a Recorder. To couple a Locomotive with a tape loaded, hold an ordinary block when you sneak and
        right-click it, so you don&apos;t take the tape out.
      </p>

      <h3 className={subheading}>Running by itself</h3>
      <p className={`mt-2 ${body}`}>
        With a tape loaded and nobody in the driver&apos;s seat, the train drives the route by itself, stops where you
        stopped and sets the junctions the way you went. Anyone who takes the driver&apos;s seat drives it by hand until
        they leave. With no fuel, the train stops following the tape.
      </p>
      <p className={`mt-3 ${body}`}>
        A train on its route keeps running when nobody is near, as long as it has fuel and nobody is aboard, and it uses
        less fuel while it does. It appears where it has got to when a player comes close.
      </p>
      <p className={`mt-3 ${body}`}>
        Give each line one train, or run several trains the same way round a loop with room between them. While nobody
        is near, a train keeps its distance from other trains and waits behind them. Two trains that meet head-on on one
        line both stop and wait. With players close by, trains on the same track can still{" "}
        <Link href="/wiki/vehicles#destruction" className={link}>
          collide
        </Link>
        .
      </p>

      <WikiSectionHeading id="cargo-docks">Cargo and docks</WikiSectionHeading>
      <p className={body}>
        Cargo travels in the Flat Car, whose hold takes any item. The car has no seat to open it from, so right-click
        the car and click the chest in its menu. Riders stand on its deck.
      </p>
      <p className={`mt-3 ${body}`}>
        The car&apos;s owner can always open the hold, and so can the faction of a faction-owned car. While the
        whitelist is on, characters on the list and members of the switched-on groups can open it too. A ticket
        doesn&apos;t open it.
      </p>

      <h3 className={subheading}>Docks</h3>
      <p className={`mt-2 ${body}`}>
        A dock is a container that your train loads from or unloads into at a recorded stop. Craft a{" "}
        <WikiItemLink name="Train Track Dock" /> at the <StationLink name="Engineer Station" />. Without sneaking,
        right-click a chest, barrel, shulker box, hopper, dispenser or dropper that you can open. The first click makes
        it a load dock, the second an unload dock and the third removes the dock. Breaking the block removes it too.
      </p>
      <p className={`mt-3 ${body}`}>
        When your train stops at a recorded stop, each car with storage uses the docks within 4 blocks of it. It takes
        items from a load dock and leaves its cargo in an unload dock.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>The whole train moves up to 576 items at each stop, which is 9 stacks of 64.</li>
        <li>Docks load and unload Flat Cars only; Coal Cars are skipped.</li>
        <li>A dock only works with cars owned by the character who marked it.</li>
        <li>Docks keep working while the train runs with nobody near.</li>
      </ul>

      <SeeAlso hrefs={["/wiki/vehicles", "/wiki/faction-vehicles", "/wiki/stations"]} />
    </WikiPage>
  );
}
