using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Dot.Data;

public sealed class DotDbContext(DbContextOptions<DotDbContext> options)
    : IdentityDbContext(options)
{
}
